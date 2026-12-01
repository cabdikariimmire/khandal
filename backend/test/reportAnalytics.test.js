const test = require('node:test');
const assert = require('node:assert/strict');
const connectDB = require('../src/config/db');
const Qandal = require('../src/models/Qandal');
const Product = require('../src/models/Product');
const Sale = require('../src/models/Sale');
const Expense = require('../src/models/Expense');
const Debt = require('../src/models/Debt');
const Customer = require('../src/models/Customer');
const { getDashboardMetrics, getDetailedReport } = require('../src/controllers/reportController');
const { saleLineCosting, dateKey } = require('../src/utils/profitReport');

const testDbName = process.env.MYSQL_TEST_DATABASE_REPORTS || 'khandal_report_analytics_test';

const invoke = async (handler, req) => {
  let statusCode = 200;
  return new Promise((resolve) => {
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        resolve({ statusCode, payload });
        return this;
      },
    };
    Promise.resolve(handler(req, res)).catch((error) => resolve({ statusCode: 500, payload: { error: error.message } }));
  });
};

test('report analytics endpoints deliver accurate period aggregations, module breakdowns, and profit calculations', async (t) => {
  try {
    await connectDB(testDbName, { autoSeed: false, throwOnError: true });
    await connectDB.dropAllTables();
  } catch (err) {
    t.skip('Local MySQL test database not reachable, skipping integration test: ' + err.message);
    return;
  }
  t.after(async () => {
    try {
      await connectDB.dropAllTables();
      await connectDB.closeDB();
    } catch (_) {}
  });

  const qandal = await Qandal.create({ name: 'Report Test Store', code: 'report-test-store', status: 'active' });
  const otherQandal = await Qandal.create({ name: 'Other Store', code: 'other-store', status: 'active' });

  // Create products in different categories
  const timber = await Product.create({
    qandalId: qandal._id,
    name: 'Muraale Timber',
    category: 'Alwaax',
    stockUnit: 'Xabbo',
    unit: 'Xabbo',
    costPrice: 10.0,
    sellingPrice: 15.0,
    stockQuantity: 50,
    alertQuantity: 10,
  });

  const nails = await Product.create({
    qandalId: qandal._id,
    name: 'Musbaar 3-inch',
    category: 'Biraha',
    stockUnit: 'Kg',
    unit: 'Kg',
    costPrice: 2.0,
    sellingPrice: 3.5,
    stockQuantity: 4, // low stock!
    alertQuantity: 5,
  });

  const outOfStockItem = await Product.create({
    qandalId: qandal._id,
    name: 'Pipes 2-inch',
    category: 'Tuubooyin',
    stockUnit: 'Mitir',
    unit: 'Mitir',
    costPrice: 4.0,
    sellingPrice: 6.0,
    stockQuantity: 0, // out of stock!
    alertQuantity: 5,
  });

  // Customer
  const customer = await Customer.create({
    qandalId: qandal._id,
    name: 'Ahmed Cali',
    phone: '252615000000',
    currentDebt: 25.0,
  });

  // Create sales:
  // Sale 1 (Today): Paid, Timber 2 pcs ($30 rev, $20 cogs, $10 profit), Paid $30, Debt $0
  const now = new Date();
  const timberLine = {
    productId: timber._id,
    productName: timber.name,
    productCategory: timber.category,
    quantity: 2,
    unit: 'Xabbo',
    saleUnit: 'Xabbo',
    unitPrice: 15.0,
    subtotal: 30.0,
    ...saleLineCosting(timber, 2, 30.0),
  };

  const sale1 = await Sale.create({
    qandalId: qandal._id,
    invoiceNumber: 'INV-001',
    customerId: customer._id,
    customerName: customer.name,
    customerPhone: customer.phone,
    totalAmount: 30.0,
    amountPaid: 30.0,
    debtAmount: 0,
    paymentStatus: 'paid',
    createdBy: 'test-user',
    items: [timberLine],
    createdAt: now,
  });

  // Sale 2 (Today): Partial, Nails 10 Kg ($35 rev, $20 cogs, $15 profit), Paid $20, Debt $15
  const nailsLine = {
    productId: nails._id,
    productName: nails.name,
    productCategory: nails.category,
    quantity: 10,
    unit: 'Kg',
    saleUnit: 'Kg',
    unitPrice: 3.5,
    subtotal: 35.0,
    ...saleLineCosting(nails, 10, 35.0),
  };

  const sale2 = await Sale.create({
    qandalId: qandal._id,
    invoiceNumber: 'INV-002',
    customerId: customer._id,
    customerName: customer.name,
    customerPhone: customer.phone,
    totalAmount: 35.0,
    amountPaid: 20.0,
    debtAmount: 15.0,
    paymentStatus: 'partial',
    createdBy: 'test-user',
    items: [nailsLine],
    createdAt: now,
  });

  // Sale 3 (Pending): Should be excluded from revenue / profit
  const sale3Pending = await Sale.create({
    qandalId: qandal._id,
    invoiceNumber: 'INV-003-PENDING',
    totalAmount: 50.0,
    amountPaid: 0,
    debtAmount: 50.0,
    paymentStatus: 'pending',
    createdBy: 'test-user',
    items: [timberLine],
    createdAt: now,
  });

  // Sale 4 (Cancelled): Should be excluded from revenue / profit / list
  const sale4Cancelled = await Sale.create({
    qandalId: qandal._id,
    invoiceNumber: 'INV-004-CANCELLED',
    totalAmount: 100.0,
    amountPaid: 0,
    debtAmount: 0,
    paymentStatus: 'cancelled',
    createdBy: 'test-user',
    items: [timberLine],
    createdAt: now,
  });

  // Expenses for today: Rent $15, Fuel $5
  await Expense.create({
    qandalId: qandal._id,
    title: 'Dukaanka Kiradiisa',
    category: 'Kiro',
    amount: 15.0,
    expenseDate: now,
  });

  await Expense.create({
    qandalId: qandal._id,
    title: 'Shidaal Gaari',
    category: 'Shidaal',
    amount: 5.0,
    expenseDate: now,
  });

  // Debts: active customer debt, active supplier payable, cleared debt
  await Debt.create({
    qandalId: qandal._id,
    type: 'customer_debt',
    partyName: customer.name,
    title: 'Deyn Iibka INV-002',
    originalAmount: 15.0,
    remainingAmount: 15.0,
    status: 'active',
  });

  await Debt.create({
    qandalId: qandal._id,
    type: 'supplier_payable',
    partyName: 'Shirkadda Alwaaxa',
    title: 'Alaab Keenis',
    originalAmount: 100.0,
    remainingAmount: 40.0,
    status: 'active',
  });

  await Debt.create({
    qandalId: qandal._id,
    type: 'customer_debt',
    partyName: 'Macmiil Hore',
    title: 'Deyn La Bixiyey',
    originalAmount: 50.0,
    remainingAmount: 0,
    status: 'cleared',
  });

  // 1. TEST GET /api/reports/dashboard for today
  const dashboardRes = await invoke(getDashboardMetrics, {
    user: { qandalId: qandal._id },
    query: { period: 'today' },
  });

  assert.equal(dashboardRes.statusCode, 200);
  assert.equal(dashboardRes.payload.success, true);
  const dbData = dashboardRes.payload.data;

  // Active sales revenue: Sale1 ($30) + Sale2 ($35) = $65. Pending ($50) and Cancelled ($100) excluded!
  assert.equal(dbData.totalSalesRevenue, 65.0);
  assert.equal(dbData.totalCashCollected, 50.0); // $30 + $20
  assert.equal(dbData.totalSalesDebt, 15.0);
  assert.equal(dbData.totalOrdersCount, 2);
  assert.equal(dbData.pendingSalesCount, 1);
  assert.equal(dbData.pendingSalesTotal, 50.0);

  // Profit calculations:
  // Revenue: $65.0
  // COGS: Timber (2 * $10 = $20) + Nails (10 * $2 = $20) = $40.0
  // Gross Profit: $65.0 - $40.0 = $25.0
  // Expenses: $15 + $5 = $20.0
  // Net Profit: $25.0 - $20.0 = $5.0
  assert.equal(dbData.periodSalesRevenue, 65.0);
  assert.equal(dbData.periodCostOfGoodsSold, 40.0);
  assert.equal(dbData.periodGrossProfit, 25.0);
  assert.equal(dbData.periodExpenses, 20.0);
  assert.equal(dbData.grossProfit, 25.0);
  assert.equal(dbData.netProfit, 5.0);
  assert.equal(dbData.netCashFlow, 30.0); // Cash collected $50 - Expenses $20 = $30

  // Inventory stats
  assert.equal(dbData.totalProductsCount, 3);
  assert.equal(dbData.lowStockCount, 2); // Nails (4 <= 5) and Pipes (0 <= 5)

  // Debts stats
  assert.equal(dbData.totalCustomerDebtBalance, 15.0);
  assert.equal(dbData.totalSupplierPayableBalance, 40.0);

  // Module Breakdown object verification
  assert.ok(dbData.moduleBreakdown);
  assert.equal(dbData.moduleBreakdown.sales.revenue, 65.0);
  assert.equal(dbData.moduleBreakdown.inventory.totalProducts, 3);
  assert.equal(dbData.moduleBreakdown.debts.customerDebtOutstanding, 15.0);
  assert.equal(dbData.moduleBreakdown.debts.supplierPayableOutstanding, 40.0);
  assert.equal(dbData.moduleBreakdown.expenses.totalExpenses, 20.0);
  assert.equal(dbData.moduleBreakdown.profit.grossProfit, 25.0);
  assert.equal(dbData.moduleBreakdown.profit.netProfit, 5.0);

  // 2. TEST GET /api/reports/detailed with custom date range
  const todayStr = dateKey(now);
  const detailedRes = await invoke(getDetailedReport, {
    user: { qandalId: qandal._id },
    query: { period: 'custom', startDate: todayStr, endDate: todayStr },
  });

  assert.equal(detailedRes.statusCode, 200);
  assert.equal(detailedRes.payload.success, true);
  const detData = detailedRes.payload.data;

  assert.equal(detData.totalSalesRevenue, 65.0);
  assert.equal(detData.totalCashCollected, 50.0);
  assert.equal(detData.totalDebtCreated, 15.0);
  assert.equal(detData.totalCostOfGoodsSold, 40.0);
  assert.equal(detData.grossProfit, 25.0);
  assert.equal(detData.totalExpenses, 20.0);
  assert.equal(detData.netProfit, 5.0);
  assert.equal(detData.ordersCount, 2);

  // Margins
  assert.equal(detData.grossMargin, Math.round((25.0 / 65.0) * 100 * 100) / 100);
  assert.equal(detData.profitMargin, Math.round((5.0 / 65.0) * 100 * 100) / 100);

  // Category sales breakdown
  assert.equal(detData.categorySales['Alwaax'], 30.0);
  assert.equal(detData.categorySales['Biraha'], 35.0);

  // Expense categories breakdown
  assert.equal(detData.expenseCategories['Kiro'], 15.0);
  assert.equal(detData.expenseCategories['Shidaal'], 5.0);

  // Verify non-cancelled period sales are complete (no slice(0, 15) truncation)
  assert.ok(Array.isArray(detData.recentSales));
  // recentSales includes active sales (paid, partial, pending) but excludes cancelled
  const invoiceNums = detData.recentSales.map((s) => s.invoiceNumber);
  assert.ok(invoiceNums.includes('INV-001'));
  assert.ok(invoiceNums.includes('INV-002'));
  assert.ok(!invoiceNums.includes('INV-004-CANCELLED'));

  // Module Breakdown for subtabs
  assert.ok(detData.moduleBreakdown);
  assert.equal(detData.moduleBreakdown.sales.ordersCount, 2);
  assert.equal(detData.moduleBreakdown.inventory.lowStockCount, 2);
  assert.equal(detData.moduleBreakdown.debts.customerDebtOutstanding, 15.0);
  assert.equal(detData.moduleBreakdown.debts.supplierPayableOutstanding, 40.0);
  assert.equal(detData.moduleBreakdown.customers.totalCustomers, 1);
});
