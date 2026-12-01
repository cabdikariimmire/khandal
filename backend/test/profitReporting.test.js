const test = require('node:test');
const assert = require('node:assert/strict');
const { newId } = require('../src/config/mysqlEngine');
const {
  saleLineCosting,
  summarizeSalesProfit,
  computeNetProfit,
  periodRange,
  roundMoney,
} = require('../src/utils/profitReport');
const {
  validateProductConfiguration,
  assertSaleQuantityRules,
} = require('../src/utils/inventoryRules');

test('timber registration requires purchase cost and selling price per piece', () => {
  const validTimber = {
    name: 'Muraale',
    category: 'Alwaax',
    productKind: 'timber',
    condition: 'Celis',
    shape: 'Kab',
    unit: 'Xabbo',
    stockUnit: 'Xabbo',
    costPrice: 3.0,
    sellingPrice: 3.5,
    stockQuantity: 10,
    stockTracking: 'quantity',
    offcutPolicy: 'none',
    saleUnits: [{ name: 'Xabbo', fromStock: 1, price: 3.5, minQuantity: 1, step: 1 }],
  };

  validateProductConfiguration(validTimber);

  // Missing costPrice
  assert.throws(
    () =>
      validateProductConfiguration({
        ...validTimber,
        costPrice: undefined,
      }),
    /qiimaha soo-iibka/i
  );

  // Negative costPrice
  assert.throws(
    () =>
      validateProductConfiguration({
        ...validTimber,
        costPrice: -1,
      }),
    /qiimaha soo-iibka/i
  );

  // Invalid condition
  assert.throws(
    () =>
      validateProductConfiguration({
        ...validTimber,
        condition: 'Duug',
      }),
    /Cusub ama Celis/
  );

  // Invalid shape
  assert.throws(
    () =>
      validateProductConfiguration({
        ...validTimber,
        shape: 'Jaran',
      }),
    /Kab/
  );

  // Timber must not allow cutting or meter sale
  assert.throws(
    () =>
      validateProductConfiguration({
        ...validTimber,
        stockTracking: 'remaining_ledger',
      }),
    /xabbo/
  );
});

test('automatic profit calculation accurately computes Revenue, COGS, and Gross Profit for timber sales', () => {
  // Scenario from requirements:
  // Product: Muraale timber, cost $3.00, selling price $3.50.
  // 4 pieces sold: Revenue $14.00, COGS $12.00, Gross Profit $2.00.
  const timberProduct = {
    _id: newId(),
    name: 'Muraale',
    category: 'Alwaax',
    condition: 'Celis',
    shape: 'Kab',
    costPrice: 3.0,
    sellingPrice: 3.5,
  };

  const lineSnapshot = saleLineCosting(timberProduct, 4, 14.0);
  assert.equal(lineSnapshot.stockUnitCost, 3.0);
  assert.equal(lineSnapshot.costTotal, 12.0);
  assert.equal(lineSnapshot.grossProfit, 2.0);
  assert.equal(lineSnapshot.productCategory, 'Alwaax');

  const sale = {
    _id: newId(),
    invoiceNumber: 'INV-1001',
    createdAt: new Date(),
    items: [
      {
        productId: timberProduct._id,
        productName: 'Muraale',
        quantity: 4,
        unit: 'Xabbo',
        saleUnit: 'Xabbo',
        unitPrice: 3.5,
        subtotal: 14.0,
        ...lineSnapshot,
      },
    ],
  };

  const summary = summarizeSalesProfit([sale], [timberProduct]);
  assert.equal(summary.revenue, 14.0);
  assert.equal(summary.cogs, 12.0);
  assert.equal(summary.grossProfit, 2.0);

  const row = summary.rows[0];
  assert.equal(row.name, 'Muraale');
  assert.equal(row.quantity, 4);
  assert.equal(row.unit, 'Xabbo');
  assert.equal(row.unitPrice, 3.5);
  assert.equal(row.unitCost, 3.0);
  assert.equal(row.revenue, 14.0);
  assert.equal(row.cogs, 12.0);
  assert.equal(row.grossProfit, 2.0);
  assert.equal(row.profit, 2.0);
});

test('historical cost and profit remain unchanged when product costPrice is later updated', () => {
  const product = {
    _id: newId(),
    name: 'Muraale',
    category: 'Alwaax',
    costPrice: 3.0,
  };

  // Original sale made when costPrice was $3.00
  const historicalLine = {
    productId: product._id,
    productName: 'Muraale',
    quantity: 4,
    unit: 'Xabbo',
    saleUnit: 'Xabbo',
    unitPrice: 3.5,
    subtotal: 14.0,
    ...saleLineCosting(product, 4, 14.0),
  };

  // Later, product cost increases to $4.50
  const updatedProduct = {
    ...product,
    costPrice: 4.5,
  };

  const sale = {
    _id: newId(),
    invoiceNumber: 'INV-1001',
    createdAt: new Date(),
    items: [historicalLine],
  };

  const summary = summarizeSalesProfit([sale], [updatedProduct]);
  // Historical COGS and gross profit MUST reflect the recorded snapshot ($12.00 and $2.00), not the new cost ($18.00)
  assert.equal(summary.cogs, 12.0);
  assert.equal(summary.grossProfit, 2.0);
  assert.equal(summary.rows[0].cogs, 12.0);
  assert.equal(summary.rows[0].grossProfit, 2.0);
});

test('net profit correctly subtracts operating expenses from gross profit', () => {
  const grossProfit = 250.0;
  const totalExpenses = 75.5;
  const netProfit = computeNetProfit(grossProfit, totalExpenses);
  assert.equal(netProfit, 174.5);

  // If expenses exceed gross profit, net profit is negative
  assert.equal(computeNetProfit(50.0, 80.0), -30.0);
});

test('Musbaar and Shamato sales enforce weight rules and costing', () => {
  // Musbaar: 1 Tumin = 0.125 Kg. Cost per Kg = $2.00.
  const musbaar = {
    _id: newId(),
    name: 'Musbaar',
    category: 'Biraha',
    productKind: 'musbaar',
    costPrice: 2.0,
  };

  // Sale of 2 Tumin = 0.25 Kg. Selling price per Tumin = $0.35. Subtotal = $0.70.
  const stockQty = 2 * 0.125; // 0.25 Kg
  const musbaarCosting = saleLineCosting(musbaar, stockQty, 0.7);
  assert.equal(musbaarCosting.costTotal, 0.5); // 0.25 * $2.00 = $0.50
  assert.equal(roundMoney(musbaarCosting.grossProfit), 0.2); // $0.70 - $0.50 = $0.20

  // Shamato: minimum sale is 1/8 Kg (0.125 Kg)
  assertSaleQuantityRules(
    { name: 'Shamato', productKind: 'shamato', unit: 'Kg' },
    { name: 'Kg' },
    { quantity: 0.125, stockQuantity: 0.125, isAmountSale: false }
  );
  assert.throws(
    () =>
      assertSaleQuantityRules(
        { name: 'Shamato', productKind: 'shamato', unit: 'Kg' },
        { name: 'Kg' },
        { quantity: 0.05, stockQuantity: 0.05, isAmountSale: false }
      ),
    /1\/8 Kg/
  );
});

test('timezone-aware period ranges partition sales accurately in Africa/Nairobi', () => {
  const todayRange = periodRange('today', { timeZone: 'Africa/Nairobi' });
  assert.ok(todayRange.start < todayRange.end);
  const diffHours = (todayRange.end - todayRange.start) / (1000 * 60 * 60);
  assert.equal(diffHours, 24);

  const yesterdayRange = periodRange('yesterday', { timeZone: 'Africa/Nairobi' });
  assert.equal(yesterdayRange.end.getTime(), todayRange.start.getTime());

  const monthRange = periodRange('month', { timeZone: 'Africa/Nairobi' });
  assert.ok(monthRange.start <= todayRange.start);
  assert.ok(monthRange.end >= todayRange.end);
});

test('summarizeSalesProfit excludes pending and cancelled sales until approved as paid', () => {
  const product = {
    _id: newId(),
    name: 'Muraale',
    category: 'Alwaax',
    costPrice: 3.0,
    sellingPrice: 5.0,
  };
  const line = {
    productId: product._id,
    productName: 'Muraale',
    quantity: 2,
    unit: 'Xabbo',
    saleUnit: 'Xabbo',
    unitPrice: 5.0,
    subtotal: 10.0,
    ...saleLineCosting(product, 2, 10.0),
  };

  const pendingSale = { _id: newId(), invoiceNumber: 'INV-2001', paymentStatus: 'pending', items: [line] };
  const cancelledSale = { _id: newId(), invoiceNumber: 'INV-2002', paymentStatus: 'cancelled', items: [line] };

  const beforeApprove = summarizeSalesProfit([pendingSale, cancelledSale], [product]);
  assert.equal(beforeApprove.revenue, 0);
  assert.equal(beforeApprove.cogs, 0);
  assert.equal(beforeApprove.grossProfit, 0);
  assert.equal(beforeApprove.rows.length, 0);

  const approvedSale = { ...pendingSale, paymentStatus: 'paid' };
  const afterApprove = summarizeSalesProfit([approvedSale, cancelledSale], [product]);
  assert.equal(afterApprove.revenue, 10.0);
  assert.equal(afterApprove.cogs, 6.0);
  assert.equal(afterApprove.grossProfit, 4.0);
  assert.equal(afterApprove.rows.length, 1);
});
