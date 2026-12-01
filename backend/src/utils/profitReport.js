// Shared costing and profit-reporting helpers.
//
// Costing method: weighted-average cost per stock unit (Product.costPrice),
// which is the method already used when stock is received. The cost is
// snapshotted onto every sale line at the moment of sale, so later purchases
// or price edits never change historical COGS or profit.

const BUSINESS_TIMEZONE = process.env.BUSINESS_TIMEZONE || 'Africa/Nairobi';

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const roundCost = (value) => Math.round((Number(value) + Number.EPSILON) * 10000) / 10000;

// ---------------------------------------------------------------------------
// Business-timezone date helpers
// ---------------------------------------------------------------------------
const dateKey = (value, timeZone = BUSINESS_TIMEZONE) => new Intl.DateTimeFormat('en-CA', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date(value));

const timeZoneOffsetMs = (date, timeZone) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date).map((part) => [part.type, part.value]));
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
};

// UTC instant at which the given business-calendar day (YYYY-MM-DD) starts.
const startOfBusinessDay = (key, timeZone = BUSINESS_TIMEZONE) => {
  const guess = new Date(`${key}T00:00:00Z`);
  return new Date(guess.getTime() - timeZoneOffsetMs(guess, timeZone));
};

const addDaysToKey = (key, days) => {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const isDateKey = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));

// Returns { start, end } (end exclusive) in UTC for a named period, or null for "all".
const periodRange = (period, { startDate, endDate, now = new Date(), timeZone = BUSINESS_TIMEZONE } = {}) => {
  const today = dateKey(now, timeZone);
  const range = (fromKey, toKeyExclusive) => ({
    start: startOfBusinessDay(fromKey, timeZone),
    end: startOfBusinessDay(toKeyExclusive, timeZone),
    startKey: fromKey,
    endKey: addDaysToKey(toKeyExclusive, -1),
  });

  if (period === 'today') return range(today, addDaysToKey(today, 1));
  if (period === 'yesterday') return range(addDaysToKey(today, -1), today);
  if (period === 'week') {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    return range(addDaysToKey(today, -weekday), addDaysToKey(today, 1));
  }
  if (period === 'month') {
    const first = `${today.slice(0, 7)}-01`;
    const next = new Date(`${first}T00:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + 1);
    return range(first, next.toISOString().slice(0, 10));
  }
  if (period === 'last_month') {
    const thisFirst = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
    const lastFirst = new Date(thisFirst.getTime());
    lastFirst.setUTCMonth(lastFirst.getUTCMonth() - 1);
    return range(lastFirst.toISOString().slice(0, 10), thisFirst.toISOString().slice(0, 10));
  }
  if (period === 'last_30_days') {
    return range(addDaysToKey(today, -29), addDaysToKey(today, 1));
  }
  if (period === 'year') return range(`${today.slice(0, 4)}-01-01`, `${Number(today.slice(0, 4)) + 1}-01-01`);
  if (isDateKey(startDate) || isDateKey(endDate)) {
    const fromKey = isDateKey(startDate) ? startDate : '1970-01-01';
    const toKey = isDateKey(endDate) ? endDate : today;
    return range(fromKey, addDaysToKey(toKey, 1));
  }
  return null;
};

// ---------------------------------------------------------------------------
// Sale-line costing
// ---------------------------------------------------------------------------
const describeProduct = (product = {}) => [
  product.materialType,
  product.variantName,
  product.condition,
  product.shape,
].map((value) => String(value || '').trim()).filter(Boolean).join(' • ');

// Snapshot cost data for one sale line. `stockQuantity` is in stock units
// (e.g. pieces for timber, Kg for Musbaar), matching Product.costPrice.
const saleLineCosting = (product, stockQuantity, subtotal) => {
  const stockUnitCost = roundCost(Math.max(0, Number(product?.costPrice) || 0));
  const costTotal = roundCost(stockUnitCost * Number(stockQuantity || 0));
  return {
    productCategory: product?.category || '',
    productDetails: describeProduct(product),
    stockUnitCost,
    costTotal,
    grossProfit: roundCost(Number(subtotal || 0) - costTotal),
  };
};

// Line COGS: uses the stored snapshot; legacy lines without one fall back to
// the product's current cost and are flagged as estimated.
const lineCost = (item, currentCostByProductId = new Map()) => {
  if (item.costTotal !== null && item.costTotal !== undefined && Number.isFinite(Number(item.costTotal))) {
    return { cost: Number(item.costTotal), estimated: false };
  }
  const fallbackUnitCost = Number(currentCostByProductId.get(String(item.productId))) || 0;
  return { cost: fallbackUnitCost * Number(item.stockQuantity ?? item.quantity ?? 0), estimated: true };
};

// Aggregate sale lines per product + sale unit.
const summarizeSalesProfit = (sales = [], products = []) => {
  const productById = new Map(products.map((product) => [String(product._id), product]));
  const currentCostByProductId = new Map(products.map((product) => [String(product._id), product.costPrice || 0]));
  const rowsByKey = new Map();
  let revenue = 0;
  let cogs = 0;
  let estimatedLines = 0;

  for (const sale of sales) {
    if (sale.paymentStatus === 'pending' || sale.paymentStatus === 'cancelled') continue;
    for (const item of sale.items || []) {
      const productId = String(item.productId);
      const unitName = item.saleUnit || item.unit || '';
      const key = `${productId}::${unitName.toLowerCase()}`;
      const { cost, estimated } = lineCost(item, currentCostByProductId);
      const lineRevenue = Number(item.subtotal) || 0;
      if (estimated) estimatedLines += 1;
      revenue += lineRevenue;
      cogs += cost;

      if (!rowsByKey.has(key)) {
        const product = productById.get(productId);
        rowsByKey.set(key, {
          productId,
          name: item.productName,
          category: item.productCategory || product?.category || '',
          details: item.productDetails || describeProduct(product),
          unit: unitName,
          quantity: 0,
          revenue: 0,
          cogs: 0,
          grossProfit: 0,
          salesCount: 0,
          invoices: [],
          costEstimated: false,
        });
      }
      const row = rowsByKey.get(key);
      row.quantity += Number(item.quantity) || 0;
      row.revenue += lineRevenue;
      row.cogs += cost;
      row.grossProfit += lineRevenue - cost;
      row.salesCount += 1;
      row.costEstimated = row.costEstimated || estimated;
      if (sale.invoiceNumber && !row.invoices.includes(sale.invoiceNumber)) row.invoices.push(sale.invoiceNumber);
    }
  }

  const rows = [...rowsByKey.values()].map((row) => ({
    ...row,
    profit: roundMoney(row.grossProfit),
    quantity: roundCost(row.quantity),
    revenue: roundMoney(row.revenue),
    cogs: roundMoney(row.cogs),
    grossProfit: roundMoney(row.grossProfit),
    unitPrice: row.quantity > 0 ? roundMoney(row.revenue / row.quantity) : 0,
    unitCost: row.quantity > 0 ? roundCost(row.cogs / row.quantity) : 0,
  })).sort((a, b) => b.revenue - a.revenue);

  return {
    rows,
    revenue: roundMoney(revenue),
    cogs: roundMoney(cogs),
    grossProfit: roundMoney(revenue - cogs),
    estimatedLines,
  };
};

// Net profit = gross profit − recorded operating expenses for the same period.
const computeNetProfit = (grossProfit, expensesTotal) => roundMoney(Number(grossProfit || 0) - Number(expensesTotal || 0));

module.exports = {
  BUSINESS_TIMEZONE,
  roundMoney,
  roundCost,
  dateKey,
  startOfBusinessDay,
  addDaysToKey,
  periodRange,
  describeProduct,
  saleLineCosting,
  lineCost,
  summarizeSalesProfit,
  computeNetProfit,
};

