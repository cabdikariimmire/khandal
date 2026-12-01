const normalize = (value) => String(value || '').trim().toLowerCase();

const roundQuantity = (value, places = 12) => {
  const factor = 10 ** places;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
};

const productText = (product) => normalize(`${product.category || ''} ${product.name || ''} ${product.variantName || ''}`);

const PRODUCT_KINDS = ['general', 'timber', 'pipe', 'roofing', 'musbaar', 'shamato', 'meter'];
const explicitKind = (product) => (PRODUCT_KINDS.includes(product?.productKind) ? product.productKind : '');

// An explicit productKind (set by the new registration form) always wins;
// legacy products without one keep being classified from their text.
const isMusbaar = (product) => {
  const kind = explicitKind(product);
  if (kind) return kind === 'musbaar';
  return /(^|\s)musbaar(\s|$)/i.test(String(product.name || '').trim());
};
const isShamato = (product) => {
  const kind = explicitKind(product);
  if (kind) return kind === 'shamato';
  return /(^|\s)shamato(\s|$)/i.test(String(product.name || '').trim());
};
const isTimberProduct = (product) => {
  const kind = explicitKind(product);
  if (kind) return kind === 'timber';
  return /timber|alwaax|wood|muraale|steeli\s+(queatro|shinga)/i.test(productText(product));
};
const isPipeProduct = (product) => {
  const kind = explicitKind(product);
  if (kind) return kind === 'pipe';
  return /pipe|tuubo|tubo|plumbing/i.test(productText(product));
};
const isMeterProduct = (product) => {
  const kind = explicitKind(product);
  if (kind) return kind === 'meter';
  return product?.behaviorMode === 'meter_cuttable';
};

const isRoofingProduct = (product) => {
  const kind = explicitKind(product);
  if (kind) return kind === 'roofing';
  const text = productText(product);
  return text.includes('jiingad') || text.includes('roof') || text.includes('sheet') || text.includes('saqaf');
};

const resolveProductKind = (product) => {
  if (isMusbaar(product)) return 'musbaar';
  if (isShamato(product)) return 'shamato';
  if (isPipeProduct(product)) return 'pipe';
  if (isMeterProduct(product)) return 'meter';
  if (isTimberProduct(product)) return 'timber';
  if (isRoofingProduct(product)) return 'roofing';
  return 'general';
};

const isWholeNumber = (value) => Number.isFinite(Number(value)) && Math.abs(Number(value) - Math.round(Number(value))) < 0.000001;

const isNewCondition = (product) => ['new', 'cusub', 'fresh'].includes(normalize(product.condition));

const isHalfUnit = (unit) => {
  const name = normalize(unit.name);
  return name.includes('half') || name.includes('bar') || name.includes('1/2') || Number(unit.fromStock) < 1;
};

const isAllowedMusbaarUnitName = (uName) => (
  uName === 'tumin' || uName === 'kg' || uName.startsWith('kartoon')
);

const isAllowedShamatoUnitName = (uName) => (
  uName === 'kg'
  || uName === 'kiish'
  || uName === 'jawaan'
  || uName.startsWith('jawaan')
  || uName === 'nus jawaan'
  || uName.startsWith('nus jawaan')
  || uName === '1/2 jawaan'
  || uName.startsWith('1/2 jawaan')
  || uName === 'half jawaan'
  || uName.startsWith('half jawaan')
);

const nearlyMultiple = (value, step, min) => {
  const offset = roundQuantity(value - min);
  if (offset < -0.000001) return false;
  return Math.abs(offset / step - Math.round(offset / step)) < 0.00001;
};

const ruleError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const validateProductConfiguration = (product) => {
  const saleUnits = Array.isArray(product.saleUnits) ? product.saleUnits : [];
  const names = new Set();
  for (const unit of saleUnits) {
    const name = String(unit?.name || '').trim();
    const fromStock = Number(unit?.fromStock);
    const minQuantity = Number(unit?.minQuantity);
    const step = Number(unit?.step);
    if (!name) throw ruleError('Unit-ka iibka magac ayuu u baahan yahay.');
    const key = name.toLowerCase();
    if (names.has(key)) throw ruleError(`Unit-ka iibka '${name}' laba jeer lama isticmaali karo.`);
    names.add(key);
    if (!Number.isFinite(fromStock) || fromStock <= 0) throw ruleError(`Conversion-ka '${name}' waa inuu ka weyn yahay eber.`);
    if (!Number.isFinite(minQuantity) || minQuantity <= 0 || !Number.isFinite(step) || step <= 0) {
      throw ruleError(`Minimum/step-ka unit-ka '${name}' sax ma aha.`);
    }
  }

  if (saleUnits.length === 0) throw ruleError('Ugu yaraan hal selling unit ayaa loo baahan yahay.');

  if (isTimberProduct(product)) {
    if (product.costPrice === undefined || product.costPrice === null || !Number.isFinite(Number(product.costPrice)) || Number(product.costPrice) < 0) {
      throw ruleError('Alwaaxda waxay u baahan tahay qiimaha soo-iibka (Cost per Piece >= 0).');
    }
    if (product.sellingPrice === undefined || product.sellingPrice === null || !Number.isFinite(Number(product.sellingPrice)) || Number(product.sellingPrice) <= 0) {
      throw ruleError('Alwaaxda waxay u baahan tahay qiimaha iibka (Selling Price per Piece > 0).');
    }
    const condition = normalize(product.condition);
    const shape = normalize(product.shape).replace(/[’]/g, "'");
    if (condition && !['new', 'cusub', 'reused', 'celis'].includes(condition)) {
      throw ruleError('Xaaladda timber-ku waa inay noqotaa Cusub ama Celis.');
    }
    if (shape && !['kab', "kab la'aan", 'ligaajo'].includes(shape)) {
      throw ruleError("Qaabka timber-ku waa inuu noqdaa Kab, Kab la'aan, ama Ligaajo.");
    }
    // Timber is sold by whole pieces only: no cutting, no meter-based sales.
    if (product.stockTracking && product.stockTracking !== 'quantity') {
      throw ruleError('Alwaaxda waxaa lagu iibiyaa xabbo; jarid iyo dherer-raadin looma oggola.');
    }
    if (product.offcutPolicy && product.offcutPolicy !== 'none') {
      throw ruleError('Alwaaxda offcut / jarid looma oggola.');
    }
    for (const unit of saleUnits) {
      if (!isWholeNumber(unit.fromStock) || Number(unit.fromStock) < 1
        || !isWholeNumber(unit.minQuantity) || Number(unit.minQuantity) < 1
        || !isWholeNumber(unit.step) || Number(unit.step) < 1) {
        throw ruleError('Alwaaxda waxaa lagu iibiyaa xabbo dhan; minimum-ka iyo step-ku waa inay noqdaan tiro dhan (1, 2, 3...).');
      }
    }
  }

  if (isMusbaar(product)) {
    if (normalize(product.stockUnit || product.unit) !== 'kg') {
      throw ruleError('Musbaar stock unit-kiisu waa inuu noqdaa Kg.');
    }
    const tumin = saleUnits.find((unit) => normalize(unit.name) === 'tumin');
    if (tumin && (Math.abs(Number(tumin.fromStock) - 0.125) > 0.000000001
      || Number(tumin.minQuantity) < 1 || !isWholeNumber(tumin.minQuantity)
      || Number(tumin.step) < 1 || !isWholeNumber(tumin.step))) {
      throw ruleError('Musbaar Tumin kasta waa inuu ka jaraa 0.125 Kg; minimum-ku waa 1 Tumin, kordhintuna waa Tumin dhan.');
    }
    if (saleUnits.some((unit) => !isAllowedMusbaarUnitName(normalize(unit.name)))) {
      throw ruleError('Musbaar waxaa lagu iibin karaa Tumin, Kg, ama Kartoon oo keliya.');
    }
  }

  if (isShamato(product)) {
    if (normalize(product.stockUnit || product.unit) !== 'kg') {
      throw ruleError('Shamato stock unit-kiisu waa inuu noqdaa Kg.');
    }
    if (saleUnits.some((unit) => !isAllowedShamatoUnitName(normalize(unit.name)))) {
      throw ruleError('Shamato waxaa lagu iibin karaa Kg, Nus Jawaan (25 Kg), Jawaan (50 Kg), ama Kiish oo keliya.');
    }
    const kgUnits = saleUnits.filter((unit) => normalize(unit.name) === 'kg');
    if (kgUnits.length === 0 || kgUnits.some((unit) => Number(unit.fromStock) !== 1 || Number(unit.minQuantity) < 0.125)) {
      throw ruleError('Shamato waxaa lagu iibin karaa ugu yaraan 1/8 Kg (0.125 Kg).');
    }
  }

  if (isRoofingProduct(product) && isNewCondition(product) && saleUnits.some(isHalfUnit)) {
    throw ruleError('Jiingad cusub waxaa lagu iibin karaa sheet buuxa oo keliya; half-sheet lama oggola.');
  }

  // Only pipes support cutting and remaining-length tracking.
  const usesLengthTracking = (product.stockTracking && product.stockTracking !== 'quantity')
    || ['separate_variant', 'track_remaining'].includes(product.offcutPolicy);
  if (usesLengthTracking && !isPipeProduct(product)) {
    throw ruleError('Jarista iyo dhererka haraya waxaa loo oggol yahay tuubooyinka oo keliya.');
  }

  const hasOriginalPieceLength = (
    Number(product.pieceLength) > 0
    || Number(product.dimensions?.length) > 0
    || (Array.isArray(product.initialPieceLengths) && product.initialPieceLengths.some((length) => Number(length) > 0))
  );
  if (usesLengthTracking && !hasOriginalPieceLength) {
    throw ruleError('Tuubada la jarayo waxay u baahan tahay dhererka asalka ah.');
  }
  return true;
};

// Category-specific sale rules shared by POS sales and website orders.
const assertSaleQuantityRules = (product, unit, { quantity, stockQuantity, isAmountSale }) => {
  if (isTimberProduct(product)) {
    if (isAmountSale) throw ruleError(`Alwaaxda '${product.name}' lacag ahaan looma iibiyo; geli tirada xabbadaha.`);
    if (!isWholeNumber(quantity) || !isWholeNumber(stockQuantity)) {
      throw ruleError(`Alwaaxda '${product.name}' waxaa lagu iibiyaa xabbo dhan oo keliya.`);
    }
  }
  if (isMusbaar(product) && normalize(unit.name) === 'tumin') {
    if (isAmountSale) throw ruleError('Musbaar Tumin lacag ahaan looma iibiyo; geli tirada Tumin-ka.');
    if (!isWholeNumber(quantity) || Number(quantity) < 1) throw ruleError('Musbaar waxaa lagu iibiyaa Tumin dhan, ugu yaraan 1 Tumin.');
  }
  if (isShamato(product) && Number(stockQuantity) < 0.125 - 0.000001) {
    throw ruleError('Shamato waxaa lagu iibin karaa ugu yaraan 1/8 Kg (0.125 Kg).');
  }
};

const calculateInventorySale = (product, line) => {
  const units = Array.isArray(product.saleUnits) && product.saleUnits.length > 0
    ? product.saleUnits
    : [{ name: product.unit || 'Xabbo', fromStock: 1, price: product.sellingPrice, minQuantity: 1, step: 1 }];
  const requestedName = String(line.saleUnit || line.unit || '').trim();
  const unit = requestedName ? units.find((item) => normalize(item.name) === normalize(requestedName)) : units[0];
  if (!unit) throw ruleError(`Unit-ka iibka ee ${product.name} lama helin.`);
  if (isRoofingProduct(product) && isNewCondition(product) && isHalfUnit(unit)) {
    throw ruleError(`Jiingad cusub '${product.name}' half-sheet ahaan looma iibin karo.`);
  }

  const fromStock = Number(unit.fromStock) || 1;
  const price = Number(unit.price ?? product.sellingPrice);
  if (!Number.isFinite(price) || price < 0 || !Number.isFinite(fromStock) || fromStock <= 0) throw ruleError(`Xeerka unit-ka '${unit.name}' ee ${product.name} sax ma aha.`);

  if (isMusbaar(product) && normalize(unit.name) === 'tumin' && Math.abs(fromStock - 0.125) > 0.000000001) {
    throw ruleError('Musbaar Tumin kasta waa inuu ka jaraa 0.125 Kg.');
  }
  if (isShamato(product)) {
    const uName = normalize(unit.name);
    if (!isAllowedShamatoUnitName(uName)) {
      throw ruleError('Shamato waxaa lagu iibin karaa Kg, Nus Jawaan (25 Kg), Jawaan (50 Kg), ama Kiish oo keliya.');
    }
    if (uName === 'kg' && (fromStock !== 1 || Number(unit.minQuantity) < 0.125)) {
      throw ruleError('Shamato waxaa lagu iibin karaa ugu yaraan 1/8 Kg (0.125 Kg).');
    }
  }

  if (product.sellByAmount && line.amount !== undefined && line.amount !== null && line.amount !== '') {
    const amount = Number(line.amount);
    const amountStep = Number(product.amountStep) || 0.25;
    if (price <= 0) throw ruleError(`Alaabta ${product.name} waxay u baahan tahay price ka weyn eber marka lacag ahaan loo iibinayo.`);
    if (!Number.isFinite(amount) || amount < amountStep || !nearlyMultiple(amount, amountStep, amountStep)) throw ruleError(`Lacagta ${product.name} waa inay ka bilaabataa ${amountStep}.`);
    const quantity = roundQuantity(amount / price);
    const stockQuantity = roundQuantity(quantity * fromStock);
    assertSaleQuantityRules(product, unit, { quantity, stockQuantity, isAmountSale: true });
    return { unit, quantity, amount, subtotal: amount, stockQuantity, unitPrice: price, isAmountSale: true };
  }

  const quantity = Number(line.quantity);
  const isPipeUnit = isPipeProduct(product) && Math.abs(fromStock - 1) < 0.000001;
  const isMeterUnit = isMeterProduct(product) || product.behaviorMode === 'meter_cuttable';
  const rawMinQuantity = Number(unit.minQuantity) || 1;
  const rawStep = Number(unit.step) || 1;
  const isAllowedPipeFraction = isPipeUnit
    && Number.isFinite(quantity)
    && quantity > 0
    && quantity < 1
    && (
      nearlyMultiple(quantity, 0.125, 0.125)
      || nearlyMultiple(quantity, 0.25, 0.25)
      || nearlyMultiple(quantity, 0.5, 0.5)
      || nearlyMultiple(quantity, 1 / 6, 1 / 6)
      || nearlyMultiple(quantity, 1 / 3, 1 / 3)
      || Math.abs(quantity - 1 / 6) < 0.001
      || Math.abs(quantity - 1 / 3) < 0.001
      || (rawStep < 1 && nearlyMultiple(quantity, rawStep, Math.min(rawMinQuantity, rawStep)))
    );
  const isAllowedMeterQuantity = isMeterUnit && Number.isFinite(quantity) && quantity > 0 && quantity >= (Number(unit.minQuantity) || 0.01);

  const minQuantity = (isAllowedPipeFraction || isAllowedMeterQuantity) ? quantity : rawMinQuantity;
  const step = (isAllowedPipeFraction || isAllowedMeterQuantity) ? quantity : rawStep;
  if (!Number.isFinite(quantity) || quantity <= 0 || (!isAllowedPipeFraction && !isAllowedMeterQuantity && (quantity < minQuantity || !nearlyMultiple(quantity, step, minQuantity)))) {
    throw ruleError(`Tirada ${product.name} waa inay ka bilaabataa ${minQuantity} ${unit.name}, kuna kordhaa ${step}.`);
  }
  const stockQuantity = roundQuantity(quantity * fromStock);
  assertSaleQuantityRules(product, unit, { quantity, stockQuantity, isAmountSale: false });
  return { unit, quantity, subtotal: roundQuantity(quantity * price), stockQuantity, unitPrice: price, isAmountSale: false };
};

module.exports = {
  normalize,
  roundQuantity,
  PRODUCT_KINDS,
  resolveProductKind,
  isWholeNumber,
  isMusbaar,
  isShamato,
  isTimberProduct,
  isPipeProduct,
  isMeterProduct,
  isRoofingProduct,
  isNewCondition,
  isHalfUnit,
  nearlyMultiple,
  validateProductConfiguration,
  assertSaleQuantityRules,
  calculateInventorySale,
};
