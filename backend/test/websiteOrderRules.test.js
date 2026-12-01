const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateWebsiteLine,
  paymentStatusFor,
} = require('../src/utils/websiteOrderRules');

const product = (overrides = {}) => ({
  _id: 'product-1',
  name: 'Shamiito',
  unit: 'Kg',
  sellingPrice: 0.35,
  stockQuantity: 100,
  saleUnits: [{ name: 'Kg', fromStock: 1, price: 0.35, minQuantity: 1, step: 1 }],
  sellByAmount: false,
  amountStep: 0.25,
  ...overrides,
});

test('calculates a normal sale unit with its stock conversion', () => {
  const line = calculateWebsiteLine(product({
    saleUnits: [{ name: 'Jawan', fromStock: 25, price: 8.75, minQuantity: 1, step: 1 }],
  }), { saleUnit: 'Jawan', quantity: 4 });

  assert.equal(line.subtotal, 35);
  assert.equal(line.stockQuantity, 100);
  assert.equal(line.unit, 'Jawan');
});

test('rejects a quantity below the configured minimum or outside the step', () => {
  assert.throws(
    () => calculateWebsiteLine(product({ saleUnits: [{ name: 'Kg', fromStock: 1, price: 0.35, minQuantity: 1, step: 1 }] }), { saleUnit: 'Kg', quantity: 0.5 }),
    /ka bilaabataa 1/
  );
  assert.throws(
    () => calculateWebsiteLine(product({ saleUnits: [{ name: 'Kg', fromStock: 1, price: 0.35, minQuantity: 1, step: 2 }] }), { saleUnit: 'Kg', quantity: 2 }),
    /ka bilaabataa 1/
  );
});

test('calculates amount-based sales such as $0.25 nail sales', () => {
  const line = calculateWebsiteLine(product({
    name: 'Musmaar',
    saleUnits: [{ name: 'Xabbo', fromStock: 1, price: 0.25, minQuantity: 1, step: 1 }],
    sellByAmount: true,
    amountStep: 0.25,
  }), { saleUnit: 'Xabbo', amount: 0.25 });

  assert.equal(line.subtotal, 0.25);
  assert.equal(line.quantity, 1);
  assert.equal(line.stockQuantity, 1);
  assert.equal(line.isAmountSale, true);
});

test('calculates paid, partial, and debt states', () => {
  assert.deepEqual(paymentStatusFor(10, 10), { debtAmount: 0, paymentStatus: 'paid' });
  assert.deepEqual(paymentStatusFor(10, 4), { debtAmount: 6, paymentStatus: 'partial' });
  assert.deepEqual(paymentStatusFor(10, 0), { debtAmount: 10, paymentStatus: 'debt' });
});
