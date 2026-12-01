const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Debt = require('../models/Debt');
const Expense = require('../models/Expense');
const Customer = require('../models/Customer');
const StockRestockLog = require('../models/StockRestockLog');
const {
  periodRange,
  summarizeSalesProfit,
  computeNetProfit,
  roundMoney,
} = require('../utils/profitReport');

// Clean date strings (YYYY-MM-DD)
const normalizeDateKey = (val) => {
  if (!val) return undefined;
  const str = String(val).trim();
  if (str.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  return undefined;
};

// @desc    Get dashboard metrics for current Qandal
// @route   GET /api/reports/dashboard
// @access  Qandal users with reports module
const getDashboardMetrics = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { period = 'today', startDate, endDate } = req.query;

    const cleanStartDate = normalizeDateKey(startDate);
    const cleanEndDate = normalizeDateKey(endDate);
    const range = periodRange(period, { startDate: cleanStartDate, endDate: cleanEndDate });

    // Use lean queries with tenant-indexed pushdown
    const sales = await Sale.find({ qandalId }).lean();
    const products = await Product.find({ qandalId }).lean();
    const expenses = await Expense.find({ qandalId }).lean();
    const debts = await Debt.find({ qandalId }).lean();
    const customers = await Customer.find({ qandalId }).lean();

    const activeSales = sales.filter((s) => s.paymentStatus !== 'pending' && s.paymentStatus !== 'cancelled');
    const pendingSales = sales.filter((s) => s.paymentStatus === 'pending');

    const totalSalesRevenue = roundMoney(activeSales.reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0));
    const totalCashCollected = roundMoney(activeSales.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0));
    const totalSalesDebt = roundMoney(activeSales.reduce((sum, s) => sum + (Number(s.debtAmount) || 0), 0));
    const totalOrdersCount = activeSales.length;

    // Filter sales and expenses by period using business timezone (Africa/Nairobi by default)
    const filterByRange = (items, dateField) => {
      if (!range) return items;
      return items.filter((item) => {
        const raw = item[dateField] || item.createdAt;
        if (!raw) return false;
        const d = new Date(raw);
        if (Number.isNaN(d.getTime())) return false;
        return d >= range.start && d < range.end;
      });
    };

    const periodSales = filterByRange(activeSales, 'createdAt');
    const periodExpenses = filterByRange(expenses, 'expenseDate');

    // Today's specific metrics
    const todayRange = periodRange('today');
    const todaySales = activeSales.filter((s) => {
      const raw = s.createdAt;
      if (!raw) return false;
      const d = new Date(raw);
      return !Number.isNaN(d.getTime()) && d >= todayRange.start && d < todayRange.end;
    });
    const todaySalesRevenue = roundMoney(todaySales.reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0));
    const todayCashCollected = roundMoney(todaySales.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0));
    const todaySummary = summarizeSalesProfit(todaySales, products);

    // Inventory metrics
    const totalProductsCount = products.length;
    const lowStockProducts = products.filter((p) => (Number(p.stockQuantity) || 0) <= (Number(p.alertQuantity) || 5));
    const outOfStockProducts = products.filter((p) => (Number(p.stockQuantity) || 0) <= 0);
    const totalStockQuantity = roundMoney(products.reduce((sum, p) => sum + (Number(p.stockQuantity) || 0), 0));
    const totalStockCostVal = roundMoney(products.reduce((sum, p) => sum + ((Number(p.costPrice) || 0) * (Number(p.stockQuantity) || 0)), 0));
    const totalStockRetailVal = roundMoney(products.reduce((sum, p) => sum + ((Number(p.sellingPrice) || 0) * (Number(p.stockQuantity) || 0)), 0));

    // Debts metrics (indexed tenant query in memory, avoiding unindexed global table scans)
    const activeCustomerDebts = debts.filter((d) => d.type === 'customer_debt' && d.status === 'active');
    const totalCustomerDebtBalance = roundMoney(activeCustomerDebts.reduce((sum, d) => sum + (Number(d.remainingAmount) || 0), 0));

    const activeSupplierPayables = debts.filter((d) => d.type === 'supplier_payable' && d.status === 'active');
    const totalSupplierPayableBalance = roundMoney(activeSupplierPayables.reduce((sum, d) => sum + (Number(d.remainingAmount) || 0), 0));

    const clearedDebts = debts.filter((d) => d.status === 'cleared');
    const totalClearedDebts = roundMoney(clearedDebts.reduce((sum, d) => sum + (Number(d.originalAmount ?? d.amount) || 0), 0));

    // Profit calculations using recorded sale-line costs (or product weighted-average cost fallback)
    const allSummary = summarizeSalesProfit(activeSales, products);
    const periodSummary = summarizeSalesProfit(periodSales, products);

    const totalExpenses = roundMoney(expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0));
    const periodExpensesTotal = roundMoney(periodExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0));

    const periodGrossProfit = periodSummary.grossProfit;
    const periodNetProfit = computeNetProfit(periodGrossProfit, periodExpensesTotal);
    const periodGrossMargin = periodSummary.revenue > 0 ? roundMoney((periodGrossProfit / periodSummary.revenue) * 100) : 0;
    const periodProfitMargin = periodSummary.revenue > 0 ? roundMoney((periodNetProfit / periodSummary.revenue) * 100) : 0;

    // Recent 5 non-cancelled sales for dashboard preview
    const recentSales = sales
      .filter((s) => s.paymentStatus !== 'cancelled')
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5);

    // Module-level breakdown for full dashboard overview
    const moduleBreakdown = {
      sales: {
        revenue: periodSummary.revenue,
        cashCollected: roundMoney(periodSales.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0)),
        debtAmount: roundMoney(periodSales.reduce((sum, s) => sum + (Number(s.debtAmount) || 0), 0)),
        ordersCount: periodSales.length,
        totalRevenueAllTime: totalSalesRevenue,
        totalOrdersAllTime: totalOrdersCount,
      },
      inventory: {
        totalProducts: totalProductsCount,
        totalStockQuantity,
        totalCostValue: totalStockCostVal,
        totalRetailValue: totalStockRetailVal,
        potentialProfit: roundMoney(totalStockRetailVal - totalStockCostVal),
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
      },
      debts: {
        customerDebtOutstanding: totalCustomerDebtBalance,
        supplierPayableOutstanding: totalSupplierPayableBalance,
        totalOutstanding: roundMoney(totalCustomerDebtBalance + totalSupplierPayableBalance),
        activeCustomerDebtsCount: activeCustomerDebts.length,
        activeSupplierPayablesCount: activeSupplierPayables.length,
        clearedDebtsTotal: totalClearedDebts,
      },
      expenses: {
        totalExpenses: periodExpensesTotal,
        expensesCount: periodExpenses.length,
        allTimeExpenses: totalExpenses,
        allTimeCount: expenses.length,
      },
      customers: {
        totalCustomers: customers.length,
        activeInPeriod: new Set(periodSales.map((s) => s.customerId || s.customerName).filter(Boolean)).size,
      },
      profit: {
        revenue: periodSummary.revenue,
        cogs: periodSummary.cogs,
        grossProfit: periodGrossProfit,
        grossMargin: periodGrossMargin,
        expenses: periodExpensesTotal,
        netProfit: periodNetProfit,
        profitMargin: periodProfitMargin,
        netCashFlow: roundMoney(roundMoney(periodSales.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0)) - periodExpensesTotal),
      },
    };

    return res.json({
      success: true,
      data: {
        totalSalesRevenue,
        totalCashCollected,
        totalSalesDebt,
        totalOrdersCount,
        pendingSalesCount: pendingSales.length,
        pendingSalesTotal: roundMoney(pendingSales.reduce((sum, s) => sum + (Number(s.totalAmount) || 0), 0)),
        todaySalesCount: todaySales.length,
        todaySalesRevenue,
        todayCashCollected,
        todayCostOfGoodsSold: todaySummary.cogs,
        todayGrossProfit: todaySummary.grossProfit,
        selectedPeriod: period,
        periodRange: range ? { start: range.start, end: range.end, startKey: range.startKey, endKey: range.endKey } : null,
        periodSalesCount: periodSales.length,
        periodSalesRevenue: periodSummary.revenue,
        periodCashCollected: roundMoney(periodSales.reduce((sum, s) => sum + (Number(s.amountPaid) || 0), 0)),
        periodSalesDebt: roundMoney(periodSales.reduce((sum, s) => sum + (Number(s.debtAmount) || 0), 0)),
        periodCostOfGoodsSold: periodSummary.cogs,
        periodGrossProfit,
        periodGrossMargin,
        periodExpenses: periodExpensesTotal,
        periodNetProfit,
        periodProfitMargin,
        periodProductsSold: periodSummary.rows,
        totalProductsCount,
        lowStockCount: lowStockProducts.length,
        lowStockItems: lowStockProducts.slice(0, 5),
        totalCustomerDebtBalance,
        totalSupplierPayableBalance,
        totalExpenses,
        totalCostOfGoodsSold: allSummary.cogs,
        grossProfit: periodGrossProfit,
        netProfit: periodNetProfit,
        grossMargin: periodGrossMargin,
        profitMargin: periodProfitMargin,
        netCashFlow: roundMoney(totalCashCollected - totalExpenses),
        recentSales,
        moduleBreakdown,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get comprehensive detailed financial report
// @route   GET /api/reports/detailed
// @access  Qandal users with reports module
const getDetailedReport = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { period = 'month', startDate, endDate } = req.query;

    const cleanStartDate = normalizeDateKey(startDate);
    const cleanEndDate = normalizeDateKey(endDate);
    const range = periodRange(period, { startDate: cleanStartDate, endDate: cleanEndDate });

    const salesQuery = { qandalId };
    const expenseQuery = { qandalId };

    if (range) {
      salesQuery.createdAt = { $gte: range.start, $lt: range.end };
      expenseQuery.$or = [
        { expenseDate: { $gte: range.start, $lt: range.end } },
        { expenseDate: null, createdAt: { $gte: range.start, $lt: range.end } },
      ];
    }

    const sales = await Sale.find(salesQuery).sort({ createdAt: -1 }).lean();
    const expenses = await Expense.find(expenseQuery).sort({ expenseDate: -1, createdAt: -1 }).lean();
    const products = await Product.find({ qandalId }).lean();
    const debts = await Debt.find({ qandalId }).sort({ createdAt: -1 }).lean();
    const customers = await Customer.find({ qandalId }).lean();
    const restockFilter = { qandalId };
    if (range) restockFilter.createdAt = { $gte: range.start, $lt: range.end };
    const restockLogs = await StockRestockLog.find(restockFilter).sort({ createdAt: 1 }).lean();

    const completedSales = sales.filter((s) => s.paymentStatus !== 'pending' && s.paymentStatus !== 'cancelled');
    const allPeriodSales = sales.filter((s) => s.paymentStatus !== 'cancelled');

    let totalSalesRevenue = 0;
    let totalCashCollected = 0;
    let totalDebtCreated = 0;

    completedSales.forEach((sale) => {
      totalSalesRevenue += Number(sale.totalAmount) || 0;
      totalCashCollected += Number(sale.amountPaid) || 0;
      totalDebtCreated += Number(sale.debtAmount) || 0;
    });

    totalSalesRevenue = roundMoney(totalSalesRevenue);
    totalCashCollected = roundMoney(totalCashCollected);
    totalDebtCreated = roundMoney(totalDebtCreated);

    const summary = summarizeSalesProfit(completedSales, products);

    // Build per-product restock & sales summary for the period
    const productById = new Map(products.map((p) => [String(p._id), p]));
    const salesByProductId = new Map(summary.rows.map((r) => [String(r.productId), r]));
    const restockMap = new Map();

    restockLogs.forEach((log) => {
      const pid = String(log.productId);
      const prod = productById.get(pid);
      const existing = restockMap.get(pid) || {
        productId: pid,
        productName: log.productName || prod?.name || 'Alaab',
        category: log.category || prod?.category || 'Guud',
        stockUnit: log.stockUnit || prod?.stockUnit || prod?.unit || 'Xabbo',
        restockCount: 0,
        totalRestockedQty: 0,
        totalRestockCost: 0,
        currentStock: Number(prod?.stockQuantity) || 0,
        batches: [],
      };
      existing.restockCount += 1;
      existing.totalRestockedQty = roundMoney(existing.totalRestockedQty + (Number(log.quantityAdded) || 0));
      existing.totalRestockCost = roundMoney(existing.totalRestockCost + (Number(log.totalCost) || 0));
      existing.batches.push({
        _id: log._id,
        date: log.createdAt,
        type: log.type,
        receivedQuantity: log.receivedQuantity,
        purchaseUnit: log.purchaseUnit,
        quantityAdded: log.quantityAdded,
        unitCost: log.unitCost,
        totalCost: log.totalCost,
        note: log.note || '',
      });
      restockMap.set(pid, existing);
    });

    // Include sold products too even if they weren't restocked in this period
    summary.rows.forEach((saleRow) => {
      const pid = String(saleRow.productId);
      if (!restockMap.has(pid)) {
        const prod = productById.get(pid);
        restockMap.set(pid, {
          productId: pid,
          productName: saleRow.productName || prod?.name || 'Alaab',
          category: prod?.category || 'Guud',
          stockUnit: prod?.stockUnit || prod?.unit || 'Xabbo',
          restockCount: 0,
          totalRestockedQty: 0,
          totalRestockCost: 0,
          currentStock: Number(prod?.stockQuantity) || 0,
          batches: [],
        });
      }
    });

    const restockSummary = Array.from(restockMap.values())
      .map((entry) => {
        const saleInfo = salesByProductId.get(entry.productId);
        return {
          ...entry,
          soldQty: saleInfo ? saleInfo.quantitySold : 0,
          revenue: saleInfo ? saleInfo.revenue : 0,
          cogs: saleInfo ? saleInfo.cogs : 0,
          grossProfit: saleInfo ? saleInfo.grossProfit : 0,
        };
      })
      .sort((a, b) => (b.restockCount - a.restockCount) || (b.revenue - a.revenue));
    const totalCostOfGoodsSold = summary.cogs;
    const grossProfit = summary.grossProfit;
    const totalExpenses = roundMoney(expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0));
    const netProfit = computeNetProfit(grossProfit, totalExpenses);
    const profitMargin = totalSalesRevenue > 0 ? roundMoney((netProfit / totalSalesRevenue) * 100) : 0;
    const grossMargin = totalSalesRevenue > 0 ? roundMoney((grossProfit / totalSalesRevenue) * 100) : 0;
    const netCashFlow = roundMoney(totalCashCollected - totalExpenses);

    // Product Category breakdown
    const categorySalesAgg = {};
    (summary.rows || []).forEach((row) => {
      const cat = row.category || 'Guud';
      categorySalesAgg[cat] = roundMoney((categorySalesAgg[cat] || 0) + (Number(row.revenue) || 0));
    });

    // Expense Categories breakdown
    const expenseCategories = {};
    expenses.forEach((e) => {
      const cat = e.category || 'Guud';
      expenseCategories[cat] = roundMoney((expenseCategories[cat] || 0) + (Number(e.amount) || 0));
    });

    // Payment status breakdown
    const paymentStatusBreakdown = {
      paid: { count: 0, total: 0 },
      partial: { count: 0, total: 0 },
      debt: { count: 0, total: 0 },
      pending: { count: 0, total: 0 },
      cancelled: { count: 0, total: 0 },
    };
    sales.forEach((s) => {
      const status = s.paymentStatus || 'paid';
      if (paymentStatusBreakdown[status]) {
        paymentStatusBreakdown[status].count += 1;
        paymentStatusBreakdown[status].total = roundMoney(paymentStatusBreakdown[status].total + (Number(s.totalAmount) || 0));
      }
    });

    // Inventory metrics & valuation
    const totalStockCostVal = roundMoney(products.reduce((sum, p) => sum + ((Number(p.costPrice) || 0) * (Number(p.stockQuantity) || 0)), 0));
    const totalStockRetailVal = roundMoney(products.reduce((sum, p) => sum + ((Number(p.sellingPrice) || 0) * (Number(p.stockQuantity) || 0)), 0));
    const lowStockProducts = products.filter((p) => (Number(p.stockQuantity) || 0) <= (Number(p.alertQuantity) || 5));
    const outOfStockProducts = products.filter((p) => (Number(p.stockQuantity) || 0) <= 0);

    const categoryStockAgg = {};
    products.forEach((p) => {
      const cat = p.category || 'Guud';
      if (!categoryStockAgg[cat]) {
        categoryStockAgg[cat] = { count: 0, stockQuantity: 0, costValue: 0, retailValue: 0 };
      }
      const qty = Number(p.stockQuantity) || 0;
      categoryStockAgg[cat].count += 1;
      categoryStockAgg[cat].stockQuantity = roundMoney(categoryStockAgg[cat].stockQuantity + qty);
      categoryStockAgg[cat].costValue = roundMoney(categoryStockAgg[cat].costValue + qty * (Number(p.costPrice) || 0));
      categoryStockAgg[cat].retailValue = roundMoney(categoryStockAgg[cat].retailValue + qty * (Number(p.sellingPrice) || 0));
    });

    // Debts breakdown
    const activeCustomerDebts = debts.filter((d) => d.type === 'customer_debt' && d.status === 'active');
    const activeSupplierPayables = debts.filter((d) => d.type === 'supplier_payable' && d.status === 'active');
    const clearedDebts = debts.filter((d) => d.status === 'cleared');
    const totalCustomerDebtBalance = roundMoney(activeCustomerDebts.reduce((sum, d) => sum + (Number(d.remainingAmount) || 0), 0));
    const totalSupplierPayableBalance = roundMoney(activeSupplierPayables.reduce((sum, d) => sum + (Number(d.remainingAmount) || 0), 0));
    const totalClearedDebts = roundMoney(clearedDebts.reduce((sum, d) => sum + (Number(d.originalAmount ?? d.amount) || 0), 0));

    // Customers ranking and metrics for this period
    const customerSpentMap = new Map();
    completedSales.forEach((s) => {
      const cKey = s.customerId ? String(s.customerId) : (s.customerName || 'Walk-in');
      const current = customerSpentMap.get(cKey) || {
        id: s.customerId || null,
        name: s.customerName || 'Walk-in',
        phone: s.customerPhone || '',
        totalSpent: 0,
        ordersCount: 0,
        debtAmount: 0,
      };
      current.totalSpent = roundMoney(current.totalSpent + (Number(s.totalAmount) || 0));
      current.ordersCount += 1;
      current.debtAmount = roundMoney(current.debtAmount + (Number(s.debtAmount) || 0));
      customerSpentMap.set(cKey, current);
    });
    const topCustomers = [...customerSpentMap.values()].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 10);

    // Module breakdown structure for subtab reporting
    const moduleBreakdown = {
      overview: {
        totalSalesRevenue,
        totalCashCollected,
        totalDebtCreated,
        totalCostOfGoodsSold,
        grossProfit,
        grossMargin,
        totalExpenses,
        netProfit,
        profitMargin,
        netCashFlow,
        ordersCount: completedSales.length,
      },
      sales: {
        totalSalesRevenue,
        totalCashCollected,
        totalDebtCreated,
        ordersCount: completedSales.length,
        paymentStatusBreakdown,
        categorySales: categorySalesAgg,
      },
      inventory: {
        totalProducts: products.length,
        totalStockQuantity: roundMoney(products.reduce((sum, p) => sum + (Number(p.stockQuantity) || 0), 0)),
        totalCostValue: totalStockCostVal,
        totalRetailValue: totalStockRetailVal,
        potentialProfit: roundMoney(totalStockRetailVal - totalStockCostVal),
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        categoryStock: categoryStockAgg,
      },
      debts: {
        customerDebtOutstanding: totalCustomerDebtBalance,
        supplierPayableOutstanding: totalSupplierPayableBalance,
        totalOutstanding: roundMoney(totalCustomerDebtBalance + totalSupplierPayableBalance),
        activeCustomerDebtsCount: activeCustomerDebts.length,
        activeSupplierPayablesCount: activeSupplierPayables.length,
        clearedDebtsTotal: totalClearedDebts,
        clearedDebtsCount: clearedDebts.length,
      },
      expenses: {
        totalExpenses,
        count: expenses.length,
        categories: expenseCategories,
      },
      customers: {
        totalCustomers: customers.length,
        activeInPeriodCount: customerSpentMap.size,
        topCustomers,
      },
    };

    return res.json({
      success: true,
      data: {
        totalSalesRevenue,
        totalCashCollected,
        totalDebtCreated,
        totalCostOfGoodsSold,
        grossProfit,
        grossMargin,
        totalExpenses,
        netProfit,
        profitMargin,
        netCashFlow,
        ordersCount: completedSales.length,
        selectedPeriod: period,
        periodRange: range ? { start: range.start, end: range.end, startKey: range.startKey, endKey: range.endKey } : null,
        topProducts: summary.rows.slice(0, 10),
        productsSold: summary.rows,
        restockSummary,
        restockLogs,
        categorySales: categorySalesAgg,
        expenseCategories,
        paymentStatusBreakdown,
        // Return all period sales so the detailed sales table shows all records with status badges (including cancelled/voided)
        recentSales: sales.filter((s) => s.paymentStatus !== 'cancelled'),
        sales: sales,
        expenses,
        inventorySummary: moduleBreakdown.inventory,
        debtsSummary: moduleBreakdown.debts,
        customersSummary: moduleBreakdown.customers,
        moduleBreakdown,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getDashboardMetrics,
  getDetailedReport,
};
