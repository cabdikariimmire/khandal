const test = require('node:test');
const assert = require('node:assert/strict');
const { checkSaleVoidEligibility, MAX_VOID_HOURS } = require('../src/utils/saleVoidRules');
const { summarizeSalesProfit } = require('../src/utils/profitReport');

test('sale void eligibility: rejects already cancelled or voided sale', () => {
  const sale = {
    _id: 'sale-1',
    paymentStatus: 'cancelled',
    createdAt: new Date().toISOString(),
  };

  const res = checkSaleVoidEligibility(sale);
  assert.strictEqual(res.eligible, false);
  assert.match(res.message, /hore ayaa loo baajiyey/i);
});

test('sale void eligibility: allows pending sale to be cancelled anytime', () => {
  // Even if created 48 hours ago, a pending reservation can be cancelled
  const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const sale = {
    _id: 'sale-pending',
    paymentStatus: 'pending',
    createdAt: twoDaysAgo,
  };

  const res = checkSaleVoidEligibility(sale);
  assert.strictEqual(res.eligible, true);
  assert.strictEqual(res.isPending, true);
});

test('sale void eligibility: allows completed sale within 24 hours', () => {
  // Created 2 hours ago
  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const sale = {
    _id: 'sale-recent',
    paymentStatus: 'paid',
    createdAt: twoHoursAgo,
  };

  const res = checkSaleVoidEligibility(sale);
  assert.strictEqual(res.eligible, true);
  assert.strictEqual(res.isPending, false);
  assert.ok(res.hoursElapsed >= 1.9 && res.hoursElapsed <= 2.1);
  assert.ok(res.hoursRemaining >= 21.9 && res.hoursRemaining <= 22.1);
});

test('sale void eligibility: rejects completed sale after 24 hours', () => {
  // Created 25 hours ago
  const twentyFiveHoursAgo = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
  const sale = {
    _id: 'sale-old',
    paymentStatus: 'paid',
    createdAt: twentyFiveHoursAgo,
  };

  const res = checkSaleVoidEligibility(sale);
  assert.strictEqual(res.eligible, false);
  assert.strictEqual(res.hoursRemaining, 0);
  assert.match(res.message, /ka badan 24 saacadood/i);
  assert.match(res.message, /25 saacadood/);
});

test('sale void eligibility: allows partial or debt sale within 24 hours', () => {
  const fiveHoursAgo = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString();
  const debtSale = {
    _id: 'sale-debt',
    paymentStatus: 'debt',
    debtAmount: 50,
    createdAt: fiveHoursAgo,
  };

  const res = checkSaleVoidEligibility(debtSale);
  assert.strictEqual(res.eligible, true);
  assert.ok(res.hoursRemaining > 18 && res.hoursRemaining < 20);
});

test('summarizeSalesProfit strictly excludes cancelled/voided sales from revenue and gross profit', () => {
  const sales = [
    {
      _id: 's-valid-1',
      paymentStatus: 'paid',
      totalAmount: 100,
      items: [{ productName: 'Bir', quantity: 2, subtotal: 100, costTotal: 70, grossProfit: 30 }],
    },
    {
      _id: 's-cancelled-erroneous',
      paymentStatus: 'cancelled',
      totalAmount: 100,
      items: [{ productName: 'Bir', quantity: 2, subtotal: 100, costTotal: 70, grossProfit: 30 }],
    },
  ];

  const summary = summarizeSalesProfit(sales);
  // Only the active sale is counted
  assert.strictEqual(summary.revenue, 100);
  assert.strictEqual(summary.cogs, 70);
  assert.strictEqual(summary.grossProfit, 30);
  assert.strictEqual(summary.rows.length, 1);
  assert.strictEqual(summary.rows[0].quantity, 2);
});
