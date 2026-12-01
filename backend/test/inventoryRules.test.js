const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateInventorySale,
  validateProductConfiguration,
} = require('../src/utils/inventoryRules');
const { normalizePieceLengths } = require('../src/utils/stockPieceLedger');

const base = (overrides = {}) => ({
  name: 'Product',
  category: 'General Construction Materials',
  condition: '',
  costPrice: 1,
  sellingPrice: 2,
  saleUnits: [{ name: 'Xabbo', fromStock: 1, price: 2, minQuantity: 1, step: 1 }],
  ...overrides,
});

test('Musbaar supports Tumin conversion of 0.125 Kg', () => {
  const product = base({
    name: 'Musbaar',
    category: 'Metals and Metal Hardware',
    stockUnit: 'Kg',
    saleUnits: [{ name: 'Tumin', fromStock: 0.125, price: 0.25, minQuantity: 1, step: 1 }],
  });
  const result = calculateInventorySale(product, { saleUnit: 'Tumin', quantity: 3 });
  assert.equal(result.stockQuantity, 0.375);
  assert.equal(result.subtotal, 0.75);
});

test('Shamato supports selling down to 1/8 Kg (0.125 Kg) and rejects less than 1/8 Kg', () => {
  const product = base({
    name: 'Shamato',
    stockUnit: 'Kg',
    unit: 'Kg',
    saleUnits: [
      { name: 'Kg', fromStock: 1, price: 1.6, minQuantity: 0.125, step: 0.125 },
      { name: 'Jawaan', fromStock: 50, price: 12, minQuantity: 1, step: 1 },
    ],
  });
  validateProductConfiguration(product);

  // Selling 1/8 Kg (0.125 Kg)
  const result1_8 = calculateInventorySale(product, { saleUnit: 'Kg', quantity: 0.125 });
  assert.equal(result1_8.stockQuantity, 0.125);
  assert.equal(result1_8.subtotal, 0.2); // 0.125 * 1.6 = 0.2

  // Selling 1 whole Jawaan (50 Kg)
  const resultJawaan = calculateInventorySale(product, { saleUnit: 'Jawaan', quantity: 1 });
  assert.equal(resultJawaan.stockQuantity, 50);
  assert.equal(resultJawaan.subtotal, 12);

  // Rejects less than 0.125 Kg
  assert.throws(() => calculateInventorySale(product, { saleUnit: 'Kg', quantity: 0.05 }), /ka bilaabataa 0.125/);
});

test('new Jiingad only allows full sheets, while reused Jiingad can sell half sheets', () => {
  const newProduct = base({
    name: 'Jiingad',
    condition: 'Cusub',
    saleUnits: [
      { name: 'Full', fromStock: 1, price: 10, minQuantity: 1, step: 1 },
      { name: 'Half', fromStock: 0.5, price: 5, minQuantity: 1, step: 1 },
    ],
  });
  assert.throws(() => validateProductConfiguration(newProduct), /half-sheet/);
  assert.throws(() => calculateInventorySale(newProduct, { saleUnit: 'Half', quantity: 1 }), /half-sheet/);

  const reusedProduct = { ...newProduct, condition: 'Celis' };
  validateProductConfiguration(reusedProduct);
  const result = calculateInventorySale(reusedProduct, { saleUnit: 'Half', quantity: 2 });
  assert.equal(result.stockQuantity, 1);
});

test('timber and pipe conversions consume their configured base stock', () => {
  const timber = base({
    name: 'Timber Muraale',
    category: 'Timber and Wood',
    stockUnit: 'Xabbo',
    stockTracking: 'quantity',
    offcutPolicy: 'none',
    saleUnits: [{ name: 'Xabbo', fromStock: 1, price: 3, minQuantity: 1, step: 1 }],
  });
  validateProductConfiguration(timber);
  assert.equal(calculateInventorySale(timber, { saleUnit: 'Xabbo', quantity: 2 }).stockQuantity, 2);

  const pipe = base({
    name: 'PVC Pipe',
    category: 'Pipes and Plumbing Accessories',
    stockUnit: 'Mitir',
    stockTracking: 'remaining_ledger',
    offcutPolicy: 'track_remaining',
    pieceLength: 6,
    saleUnits: [{ name: 'Mitir', fromStock: 1, price: 2, minQuantity: 1, step: 0.5 }],
  });
  validateProductConfiguration(pipe);
  assert.equal(calculateInventorySale(pipe, { saleUnit: 'Mitir', quantity: 3 }).stockQuantity, 3);
});

test('different variants keep their own configured prices and stock conversions', () => {
  const newSheet = base({ name: 'Jiingad', condition: 'Cusub', variantName: '0.5mm', saleUnits: [{ name: 'Full', fromStock: 1, price: 12, minQuantity: 1, step: 1 }] });
  const reusedSheet = base({ name: 'Jiingad', condition: 'Celis', variantName: '0.4mm', saleUnits: [{ name: 'Half', fromStock: 0.5, price: 5, minQuantity: 1, step: 1 }] });
  assert.equal(calculateInventorySale(newSheet, { quantity: 1 }).subtotal, 12);
  assert.equal(calculateInventorySale(reusedSheet, { saleUnit: 'Half', quantity: 1 }).stockQuantity, 0.5);
});

test('invalid duplicate or zero conversions are rejected before saving', () => {
  assert.throws(() => validateProductConfiguration(base({
    saleUnits: [
      { name: 'Kg', fromStock: 1, price: 1, minQuantity: 1, step: 1 },
      { name: 'kg', fromStock: 0, price: 1, minQuantity: 1, step: 1 },
    ],
  })), /laba jeer|ka weyn yahay eber/);
});

test('product-specific rules are not inherited from the category', () => {
  assert.throws(() => validateProductConfiguration(base({
    name: 'Musbaar',
    stockUnit: 'Kg',
    saleUnits: [{ name: 'Tumin', fromStock: 0.25, price: 1, minQuantity: 1, step: 1 }],
  })), /0.125/);

  assert.throws(() => validateProductConfiguration(base({
    name: 'Shamato',
    stockUnit: 'Kg',
    unit: 'Kg',
    saleUnits: [{ name: 'Kg', fromStock: 1, price: 1, minQuantity: 0.05, step: 0.05 }],
  })), /1\/8 Kg/);
});

test('unknown sale units are rejected instead of silently using the first unit', () => {
  assert.throws(() => calculateInventorySale(base({
    saleUnits: [{ name: 'Kg', fromStock: 1, price: 1, minQuantity: 1, step: 1 }],
  }), { saleUnit: 'Box', quantity: 1 }), /lama helin/);
});

test('timber accepts the agreed conditions and shapes without treating Kab as a cut', () => {
  for (const condition of ['Cusub', 'Celis']) {
    for (const shape of ['Kab', "Kab la'aan", 'Ligaajo']) {
      validateProductConfiguration(base({
        name: 'Muraale',
        category: 'Timber and Wood',
        condition,
        shape,
        stockUnit: 'Xabbo',
        stockTracking: 'quantity',
        offcutPolicy: 'none',
        costPrice: 3,
        sellingPrice: 3.5,
        saleUnits: [{ name: 'Xabbo', fromStock: 1, price: 3.5, minQuantity: 1, step: 1 }],
      }));
    }
  }
});

test('timber rejects unknown conditions and shapes', () => {
  assert.throws(() => validateProductConfiguration(base({
    name: 'Steeli Shinga',
    category: 'Timber and Wood',
    condition: 'La jaray',
    stockUnit: 'Xabbo',
    saleUnits: [{ name: 'Xabbo', fromStock: 1, price: 3, minQuantity: 1, step: 1 }],
  })), /Cusub ama Celis/);
  assert.throws(() => validateProductConfiguration(base({
    name: 'Steeli Queatro',
    category: 'Timber and Wood',
    shape: 'Half',
    stockUnit: 'Xabbo',
    saleUnits: [{ name: 'Xabbo', fromStock: 1, price: 3, minQuantity: 1, step: 1 }],
  })), /Kab/);
});

test('tracked stock accepts different individual lengths and rejects invalid lengths', () => {
  assert.deepEqual(normalizePieceLengths({ pieceLengths: [6, 4, 3.25] }), [6, 4, 3.25]);
  assert.deepEqual(normalizePieceLengths({ pieceLength: 6, totalLength: 14.5 }), [6, 6, 2.5]);
  assert.throws(() => validateProductConfiguration(base({
    name: 'PVC Pipe',
    category: 'Pipes and Plumbing Accessories',
    stockTracking: 'remaining_ledger',
    saleUnits: [{ name: 'Mitir', fromStock: 1, price: 2, minQuantity: 1, step: 0.5 }],
  })), /dhererka asalka ah/);
  assert.throws(() => validateProductConfiguration(base({
    name: 'Muraale Timber',
    category: 'Timber and Wood',
    stockTracking: 'remaining_ledger',
    saleUnits: [{ name: 'Mitir', fromStock: 1, price: 3, minQuantity: 1, step: 0.5 }],
  })), /Alwaaxda/);
  validateProductConfiguration(base({
    name: 'PVC Pipe 6m',
    category: 'Pipes and Plumbing Accessories',
    stockTracking: 'remaining_ledger',
    offcutPolicy: 'track_remaining',
    pieceLength: 6,
    initialPieceLengths: [6, 4.5],
    saleUnits: [{ name: 'Mitir', fromStock: 1, price: 3, minQuantity: 1, step: 0.5 }],
  }));
});

test('Shamito supports Kg (min 1 Kg), Nus Jawaan (25 Kg), and Jawaan (50 Kg)', () => {
  const shamito = base({
    name: 'Shamito Cad',
    productKind: 'shamato',
    stockUnit: 'Kg',
    unit: 'Kg',
    costPrice: 0.16,
    sellingPrice: 0.25,
    saleUnits: [
      { name: 'Kg', fromStock: 1, price: 0.25, minQuantity: 1, step: 1 },
      { name: 'Nus Jawaan (25 Kg)', fromStock: 25, price: 6.25, minQuantity: 1, step: 1 },
      { name: 'Jawaan (50 Kg)', fromStock: 50, price: 12.5, minQuantity: 1, step: 1 },
    ],
  });
  validateProductConfiguration(shamito);

  const halfBag = calculateInventorySale(shamito, { saleUnit: 'Nus Jawaan (25 Kg)', quantity: 1 });
  assert.equal(halfBag.stockQuantity, 25);
  assert.equal(halfBag.subtotal, 6.25);

  const oneKg = calculateInventorySale(shamito, { saleUnit: 'Kg', quantity: 2 });
  assert.equal(oneKg.stockQuantity, 2);
  assert.equal(oneKg.subtotal, 0.5);

  assert.throws(() => calculateInventorySale(shamito, { saleUnit: 'Kg', quantity: 0.5 }), /ka bilaabataa 1/);
});

test('Musbaar supports Tumin (1/8 Kg), Kg, and Kartoon (10 Kg)', () => {
  const musbaar = base({
    name: 'Musbaar 3 inch',
    productKind: 'musbaar',
    stockUnit: 'Kg',
    unit: 'Kg',
    costPrice: 1,
    sellingPrice: 1.6,
    saleUnits: [
      { name: 'Tumin', fromStock: 0.125, price: 0.2, minQuantity: 1, step: 1 },
      { name: 'Kg', fromStock: 1, price: 1.6, minQuantity: 0.125, step: 0.125 },
      { name: 'Kartoon (10 Kg)', fromStock: 10, price: 16, minQuantity: 1, step: 1 },
    ],
  });
  validateProductConfiguration(musbaar);

  const tumin = calculateInventorySale(musbaar, { saleUnit: 'Tumin', quantity: 1 });
  assert.equal(tumin.stockQuantity, 0.125);
  assert.equal(tumin.subtotal, 0.2);

  const kartoon = calculateInventorySale(musbaar, { saleUnit: 'Kartoon (10 Kg)', quantity: 2 });
  assert.equal(kartoon.stockQuantity, 20);
  assert.equal(kartoon.subtotal, 32);
});

test('pipes support selling fractional quantities < 1 (1/2, 1/4, 1/8)', () => {
  const pipe = base({
    name: 'Tuubo PVC 1 inch',
    category: 'Pipes and Plumbing Accessories',
    productKind: 'pipe',
    stockUnit: 'Xabbo',
    unit: 'Xabbo',
    stockTracking: 'remaining_ledger',
    offcutPolicy: 'track_remaining',
    pieceLength: 1,
    sellingPrice: 8,
    saleUnits: [
      { name: 'Xabbo', fromStock: 1, price: 8, minQuantity: 0.25, step: 0.25 },
      { name: 'Nus Tuubo (1/2)', fromStock: 0.5, price: 4, minQuantity: 1, step: 1 },
      { name: 'Rubuc Tuubo (1/4)', fromStock: 0.25, price: 2, minQuantity: 1, step: 1 },
      { name: '1/8 Tuubo', fromStock: 0.125, price: 1, minQuantity: 1, step: 1 },
    ],
  });
  validateProductConfiguration(pipe);

  const quarterDirect = calculateInventorySale(pipe, { saleUnit: 'Xabbo', quantity: 0.25 });
  assert.equal(quarterDirect.stockQuantity, 0.25);
  assert.equal(quarterDirect.subtotal, 2);

  const eighthDirect = calculateInventorySale(pipe, { saleUnit: 'Xabbo', quantity: 0.125 });
  assert.equal(eighthDirect.stockQuantity, 0.125);
  assert.equal(eighthDirect.subtotal, 1);

  const halfNamed = calculateInventorySale(pipe, { saleUnit: 'Nus Tuubo (1/2)', quantity: 1 });
  assert.equal(halfNamed.stockQuantity, 0.5);
  assert.equal(halfNamed.subtotal, 4);

  const oneSixthDirect = calculateInventorySale(pipe, { saleUnit: 'Xabbo', quantity: 1 / 6 });
  assert.equal(Math.round(oneSixthDirect.stockQuantity * 1000) / 1000, 0.167);
  assert.equal(Math.round(oneSixthDirect.subtotal * 100) / 100, 1.33);

  const oneThirdDirect = calculateInventorySale(pipe, { saleUnit: 'Xabbo', quantity: 1 / 3 });
  assert.equal(Math.round(oneThirdDirect.stockQuantity * 1000) / 1000, 0.333);
  assert.equal(Math.round(oneThirdDirect.subtotal * 100) / 100, 2.67);

  // Even a legacy pipe with minQuantity: 1 allows < 1 fractions (1/2, 1/3, 1/4, 1/6, 1/8)
  const legacyPipe = base({
    name: 'Tuubo Biyo',
    productKind: 'pipe',
    stockUnit: 'Xabbo',
    stockTracking: 'remaining_ledger',
    offcutPolicy: 'track_remaining',
    pieceLength: 6,
    sellingPrice: 6,
    saleUnits: [
      { name: 'Xabbo', fromStock: 1, price: 6, minQuantity: 1, step: 1 },
      { name: '1/6 Tuubo', fromStock: 1 / 6, price: 1, minQuantity: 1, step: 1 },
      { name: 'Mitir (m)', fromStock: 1 / 6, price: 1, minQuantity: 0.1, step: 0.1 },
    ],
  });
  const legacyHalf = calculateInventorySale(legacyPipe, { saleUnit: 'Xabbo', quantity: 0.5 });
  assert.equal(legacyHalf.stockQuantity, 0.5);
  assert.equal(legacyHalf.subtotal, 3);

  const legacyOneSixth = calculateInventorySale(legacyPipe, { saleUnit: '1/6 Tuubo', quantity: 1 });
  assert.equal(Math.round(legacyOneSixth.stockQuantity * 1000) / 1000, 0.167);
  assert.equal(legacyOneSixth.subtotal, 1);

  const legacyMeter = calculateInventorySale(legacyPipe, { saleUnit: 'Mitir (m)', quantity: 2 });
  assert.equal(Math.round(legacyMeter.stockQuantity * 1000) / 1000, 0.333);
  assert.equal(legacyMeter.subtotal, 2);
});
