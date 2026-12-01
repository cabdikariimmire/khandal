const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const { isRoofingProduct, isNewCondition, isHalfUnit, isMusbaar, isShamato, roundQuantity, assertSaleQuantityRules } = require('./inventoryRules');

const nearlyMultiple = (value, step, min) => {
  const offset = roundQuantity(value - min);
  if (offset < -0.000001) return false;
  return Math.abs(offset / step - Math.round(offset / step)) < 0.00001;
};

const fallbackSaleRule = (product) => ({
  name: product.unit || 'Xabbo',
  fromStock: 1,
  price: product.sellingPrice,
  minQuantity: 1,
  step: 1,
});

const resolveSaleRule = (product, requestedUnit) => {
  const units = Array.isArray(product.saleUnits) ? product.saleUnits : [];
  const requested = String(requestedUnit || '').trim();

  if (units.length > 0 && requested) {
    const found = units.find((unit) => String(unit.name).trim().toLowerCase() === requested.toLowerCase());
    if (!found) {
      const error = new Error(`Unit-ka iibka '${requested}' ee ${product.name} lama helin.`);
      error.statusCode = 400;
      throw error;
    }
    return found;
  }

  return units[0] || fallbackSaleRule(product);
};

const calculateWebsiteLine = (product, line) => {
  const rule = resolveSaleRule(product, line.saleUnit || line.unit);
  if (product.status === 'inactive') {
    const error = new Error(`Alaabta ${product.name} hadda lama iibin karo.`);
    error.statusCode = 400;
    throw error;
  }
  if (isRoofingProduct(product) && isNewCondition(product) && isHalfUnit(rule)) {
    const error = new Error(`Jiingad cusub '${product.name}' half-sheet ahaan looma iibin karo.`);
    error.statusCode = 400;
    throw error;
  }
  const price = Number(rule.price ?? product.sellingPrice);
  if (!Number.isFinite(price) || price < 0) {
    const error = new Error(`Qiimaha ${product.name} sax ma aha.`);
    error.statusCode = 400;
    throw error;
  }

  const fromStock = Number(rule.fromStock) || 1;
  if (!Number.isFinite(fromStock) || fromStock <= 0) {
    const error = new Error(`Conversion-ka stock-ga ee ${product.name} sax ma aha.`);
    error.statusCode = 400;
    throw error;
  }
  if (isMusbaar(product) && String(rule.name).trim().toLowerCase() === 'tumin' && Math.abs(fromStock - 0.125) > 0.000000001) {
    const error = new Error('Musbaar Tumin kasta waa inuu ka jaraa 0.125 Kg.');
    error.statusCode = 400;
    throw error;
  }
  if (isShamato(product) && (String(rule.name).trim().toLowerCase() !== 'kg' || fromStock !== 1 || Number(rule.minQuantity) < 1)) {
    const error = new Error('Shamato waxaa lagu iibin karaa ugu yaraan 1 Kg.');
    error.statusCode = 400;
    throw error;
  }

  const isAmountSale = Boolean(
    product.sellByAmount &&
    line.amount !== undefined &&
    line.amount !== null &&
    line.amount !== ''
  );
  if (isAmountSale) {
    if (price <= 0) {
      const error = new Error(`Alaabta ${product.name} lacag ahaan looma iibin karo ilaa qiime unit loo dejiyo.`);
      error.statusCode = 400;
      throw error;
    }
    const amount = Number(line.amount);
    const amountStep = Number(product.amountStep) || 0.25;
    if (!Number.isFinite(amount) || amount < amountStep || !nearlyMultiple(amount, amountStep, amountStep)) {
      const error = new Error(`Lacagta ${product.name} waa inay ka bilaabataa $${amountStep.toFixed(2)} oo ay ku kordhaa $${amountStep.toFixed(2)}.`);
      error.statusCode = 400;
      throw error;
    }
    const quantity = amount / price;
    assertSaleQuantityRules(product, rule, { quantity, stockQuantity: roundQuantity(quantity * fromStock), isAmountSale: true });
    return {
      productId: product._id,
      productName: product.name,
      unit: rule.name,
      saleUnit: rule.name,
      quantity,
      amount,
      unitPrice: price,
      subtotal: roundMoney(amount),
      stockQuantity: roundQuantity(quantity * fromStock),
      isAmountSale: true,
    };
  }

  const quantity = Number(line.quantity);
  const minQuantity = Number(rule.minQuantity) || 1;
  const step = Number(rule.step) || 1;
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
    const error = new Error(`Tirada ${product.name} sax ma aha.`);
    error.statusCode = 400;
    throw error;
  }
  if (quantity < minQuantity || !nearlyMultiple(quantity, step, minQuantity)) {
    const error = new Error(`Tirada ${product.name} waa inay ka bilaabataa ${minQuantity} oo ay ku kordhaa ${step}.`);
    error.statusCode = 400;
    throw error;
  }
  assertSaleQuantityRules(product, rule, { quantity, stockQuantity: roundQuantity(quantity * fromStock), isAmountSale: false });

  return {
    productId: product._id,
    productName: product.name,
    unit: rule.name,
    saleUnit: rule.name,
    quantity,
    unitPrice: price,
    subtotal: roundMoney(quantity * price),
    stockQuantity: roundQuantity(quantity * fromStock),
    isAmountSale: false,
  };
};

const paymentStatusFor = (total, amountPaid) => {
  const debtAmount = roundMoney(Math.max(0, Number(total) - Number(amountPaid)));
  return {
    debtAmount,
    paymentStatus: debtAmount <= 0 ? 'paid' : Number(amountPaid) > 0 ? 'partial' : 'debt',
  };
};

module.exports = {
  roundMoney,
  resolveSaleRule,
  calculateWebsiteLine,
  paymentStatusFor,
};
