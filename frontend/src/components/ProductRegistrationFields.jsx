import React, { useMemo, useState, useEffect } from 'react';

const normalize = (value) => String(value || '').trim().toLowerCase();
const roundMoney = (val) => Math.round((Number(val) + Number.EPSILON) * 100) / 100;
const roundCost = (val) => Math.round((Number(val) + Number.EPSILON) * 10000) / 10000;

const TIMBER_TYPES = [
  'Muraale',
  'Steeli Queatro',
  'Steeli Shinga',
  'Taawul Finti',
  'Taawul Kundish',
  'Bulketi',
  'Alwaax Caadi ah',
];

const ROOFING_TYPES = [
  'Jiingad Cad',
  'Jiingad Cas',
  'Bushan 34',
  'Bushan 34 Color',
  'Bacweyne 22',
  'Bacweyne 26',
  'Bacweyne Sharaxad',
  'Bac Yare (Marfujis)',
  'Jin Dhexe',
  'Safiiri Sharxleey',
  'Jiingad Jacbur',
  'Jiingad Caadi ah',
];

const detectBulkSubtype = (product) => {
  if (product?.bulkSubtype) return product.bulkSubtype;
  if (product?.productKind === 'musbaar') return 'musbaar';
  if (product?.productKind === 'shamato') return 'shamato';
  const text = normalize(`${product?.name || ''} ${product?.category || ''}`);
  if (/musbaar|nail/.test(text)) return 'musbaar';
  if (/shamato|shamiito|cement/.test(text)) return 'shamato';
  return 'other_weight';
};

const formatSmart = (value, decimals = 2) => {
  const num = Number(value) || 0;
  return num.toFixed(decimals);
};

function SmartSummaryStrip({ unitLabel, costPerUnit, sellingPerUnit, totalQty, minSaleText, extraLine }) {
  const profitPerUnit = Number(sellingPerUnit || 0) - Number(costPerUnit || 0);
  const totalCost = Number(costPerUnit || 0) * Number(totalQty || 0);
  const totalRevenue = Number(sellingPerUnit || 0) * Number(totalQty || 0);
  const totalProfit = totalRevenue - totalCost;
  const isLoss = profitPerUnit < -0.0001;

  return (
    <div
      style={{
        background: isLoss ? '#fef2f2' : '#ecfdf5',
        border: `1px solid ${isLoss ? '#fecaca' : '#a7f3d0'}`,
        borderRadius: '10px',
        padding: '10px 12px',
        marginTop: '10px',
        fontSize: '12px',
        color: isLoss ? '#991b1b' : '#065f46',
      }}
    >
      <div className="smart-summary-grid">
        <div>
          <div style={{ fontSize: '10.5px', opacity: 0.8 }}>Soo-iibka 1 {unitLabel}</div>
          <div style={{ fontWeight: 800, fontSize: '13.5px' }}>${formatSmart(costPerUnit, costPerUnit > 0 && costPerUnit < 1 ? 4 : 2)}</div>
        </div>
        <div>
          <div style={{ fontSize: '10.5px', opacity: 0.8 }}>Iibka 1 {unitLabel}</div>
          <div style={{ fontWeight: 800, fontSize: '13.5px' }}>${formatSmart(sellingPerUnit, sellingPerUnit > 0 && sellingPerUnit < 1 ? 4 : 2)}</div>
        </div>
        <div>
          <div style={{ fontSize: '10.5px', opacity: 0.8 }}>
            {isLoss ? `Khasaare 1 ${unitLabel}` : `Faa'iido 1 ${unitLabel}`}
          </div>
          <div style={{ fontWeight: 800, fontSize: '13.5px', color: isLoss ? '#dc2626' : '#059669' }}>
            {profitPerUnit >= 0 ? `+$${formatSmart(profitPerUnit)}` : `-$${formatSmart(Math.abs(profitPerUnit))}`}
          </div>
        </div>
        <div>
          <div style={{ fontSize: '10.5px', opacity: 0.8 }}>
            {totalProfit < 0 ? 'Wadarta Khasaaraha' : "Wadarta Faa'iidada"}
          </div>
          <div style={{ fontWeight: 800, fontSize: '13.5px', color: totalProfit < 0 ? '#dc2626' : '#059669' }}>
            {totalProfit >= 0 ? `+$${formatSmart(totalProfit)}` : `-$${formatSmart(Math.abs(totalProfit))}`}
          </div>
        </div>
      </div>

      <div
        style={{
          marginTop: '8px',
          paddingTop: '8px',
          borderTop: `1px dashed ${isLoss ? '#fca5a5' : '#6ee7b7'}`,
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '6px',
          fontSize: '11.5px',
        }}
      >
        <span>
          Ugu yaraan la gadi karo: <strong>{minSaleText}</strong>
        </span>
        {extraLine && <span>{extraLine}</span>}
      </div>
    </div>
  );
}

const roundPrecision = (val, dec = 6) => {
  const factor = 10 ** dec;
  return Math.round((Number(val) + Number.EPSILON) * factor) / factor;
};

const PIPE_CUT_DEFINITIONS = [
  { key: 'whole', label: '1 Tubo Dhan', fraction: 1, defaultChecked: true, isBase: true },
  { key: 'half', label: 'Nus Tuubo (1/2)', fraction: 0.5, defaultChecked: true },
  { key: 'third', label: '1/3 Tuubo', fraction: 1 / 3, defaultChecked: false },
  { key: 'quarter', label: 'Rubuc Tuubo (1/4)', fraction: 0.25, defaultChecked: true },
  { key: 'sixth', label: '1/6 Tuubo', fraction: 1 / 6, defaultChecked: true },
  { key: 'eighth', label: '1/8 Tuubo', fraction: 0.125, defaultChecked: false },
  { key: 'meter', label: 'Mitir (m)', isMeter: true, defaultChecked: true },
  { key: 'cm', label: 'Sentimitir (cm)', isCm: true, defaultChecked: false },
];

const buildPipeSaleUnits = (unitSellPrice, pieceLen = 6, enabledKeys = null, baseUnitName = 'Xabbo') => {
  const p = Number(unitSellPrice) || 0;
  const L = Number(pieceLen) > 0 ? Number(pieceLen) : 6;
  const baseName = baseUnitName || 'Xabbo';
  const keys = Array.isArray(enabledKeys) && enabledKeys.length > 0
    ? enabledKeys
    : ['whole', 'half', 'quarter', 'sixth', 'meter'];

  const units = [];
  if (keys.includes('whole')) {
    units.push({
      name: `${baseName} (${L}m)`,
      fromStock: 1,
      price: roundMoney(p),
      minQuantity: 1,
      step: 1,
      cutKey: 'whole',
    });
  }
  if (keys.includes('half')) {
    units.push({
      name: `Nus Tuubo (1/2 - ${roundPrecision(L * 0.5, 2)}m)`,
      fromStock: 0.5,
      price: roundMoney(p * 0.5),
      minQuantity: 1,
      step: 1,
      cutKey: 'half',
    });
  }
  if (keys.includes('third')) {
    units.push({
      name: `1/3 Tuubo (${roundPrecision(L / 3, 2)}m)`,
      fromStock: roundPrecision(1 / 3, 6),
      price: roundMoney(p / 3),
      minQuantity: 1,
      step: 1,
      cutKey: 'third',
    });
  }
  if (keys.includes('quarter')) {
    units.push({
      name: `Rubuc Tuubo (1/4 - ${roundPrecision(L * 0.25, 2)}m)`,
      fromStock: 0.25,
      price: roundMoney(p * 0.25),
      minQuantity: 1,
      step: 1,
      cutKey: 'quarter',
    });
  }
  if (keys.includes('sixth')) {
    units.push({
      name: `1/6 Tuubo (${roundPrecision(L / 6, 2)}m)`,
      fromStock: roundPrecision(1 / 6, 6),
      price: roundMoney(p / 6),
      minQuantity: 1,
      step: 1,
      cutKey: 'sixth',
    });
  }
  if (keys.includes('eighth')) {
    units.push({
      name: `1/8 Tuubo (${roundPrecision(L * 0.125, 2)}m)`,
      fromStock: 0.125,
      price: roundMoney(p * 0.125),
      minQuantity: 1,
      step: 1,
      cutKey: 'eighth',
    });
  }
  if (keys.includes('meter')) {
    units.push({
      name: 'Mitir (m)',
      fromStock: roundPrecision(1 / L, 6),
      price: roundMoney(p / L),
      minQuantity: 0.1,
      step: 0.01,
      cutKey: 'meter',
    });
  }
  if (keys.includes('cm')) {
    units.push({
      name: 'Sentimitir (cm)',
      fromStock: roundPrecision(0.01 / L, 6),
      price: roundMoney((p / L) * 0.01),
      minQuantity: 5,
      step: 1,
      cutKey: 'cm',
    });
  }
  return units.length > 0 ? units : [{ name: baseName, fromStock: 1, price: roundMoney(p), minQuantity: 1, step: 1 }];
};

const buildMeterSaleUnits = (perMeterPrice, pieceLen = 5.8) => {
  const p = Number(perMeterPrice) || 0;
  const len = Number(pieceLen) > 0 ? Number(pieceLen) : 5.8;
  return [
    { name: 'Mitir (m)', fromStock: 1, price: roundMoney(p), minQuantity: 0.1, step: 0.01 },
    { name: `Xabbo Dhan (${len}m)`, fromStock: len, price: roundMoney(p * len), minQuantity: 1, step: 1 },
    { name: 'Centimeter (cm)', fromStock: 0.01, price: roundMoney(p * 0.01), minQuantity: 10, step: 1 },
    { name: 'Nus Mitir (0.5m)', fromStock: 0.5, price: roundMoney(p * 0.5), minQuantity: 1, step: 1 },
  ];
};

const defaultCategoryHelperPreset = (categoryName = '', productName = '') => {
  const cat = normalize(categoryName);
  const full = normalize(`${categoryName} ${productName}`);
  if (/timber|alwaax|wood|qoryaha/.test(cat) || /muraale|steeli/.test(full)) {
    return {
      icon: '🌲',
      subtypes: TIMBER_TYPES,
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: true,
      shapes: ["Kab la'aan", 'Kab', 'Ligaajo'],
      hasLength: true,
    };
  }
  if (/jiingad|roof|sheet|saqaf/.test(cat) || /bushan|bacweyne/.test(full)) {
    return {
      icon: '🏠',
      subtypes: ROOFING_TYPES,
      hasCondition: true,
      conditions: ['Cusub', 'Celis', 'Jacbur'],
      hasShape: false,
      shapes: [],
      hasLength: true,
    };
  }
  if (/\btiir\b|tiir/.test(cat)) {
    return {
      icon: '🪵',
      subtypes: ['Tiir Qori', 'Tiir Bir ah', 'Tiir Shamiito'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: true,
      shapes: ["Kab la'aan", 'Kab'],
      hasLength: true,
    };
  }
  if (/pipe|tuubo/.test(cat)) {
    return {
      icon: '🔧',
      subtypes: ['PVC Biyo', 'PVC Koronto', 'HDPE', 'PPR'],
      hasCondition: false,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: true,
      lengths: ['1/2 inch', '3/4 inch', '1 inch', '1.5 inch', '2 inch', '3 inch', '4 inch', '6 mitir'],
    };
  }
  if (/metal|bir|musbaar|hardware/.test(cat)) {
    return {
      icon: '🔩',
      subtypes: ['Bir 6mm', 'Bir 8mm', 'Bir 10mm', 'Bir 12mm', 'Bir 14mm', 'Bir 16mm', 'Musbaar 2 inch', 'Musbaar 3 inch', 'Musbaar 4 inch'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: true,
      lengths: ['6 mitir', '12 mitir'],
    };
  }
  if (/cement|shamiito|shamito|budada/.test(cat)) {
    return {
      icon: '🧱',
      subtypes: ['Shamiito Cad', 'Shamiito Dambar (Grey)', 'Shamiito Degdeg ah', 'Gypsum / Basto'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: false,
      lengths: [],
    };
  }
  if (/paint|rinji|finishing/.test(cat)) {
    return {
      icon: '🎨',
      subtypes: ['Rinji Biyo (Water)', 'Rinji Saliid (Oil)', 'Primer', 'Undercoat', 'Rinji Dhalo'],
      hasCondition: false,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: false,
      lengths: ['1 Litar', '4 Litar (Gallon)', '20 Litar (Dhaami)'],
    };
  }
  return {
    icon: '🧩',
    subtypes: [],
    hasCondition: false,
    conditions: ['Cusub', 'Celis'],
    hasShape: false,
    shapes: ["Kab la'aan", 'Kab'],
    hasLength: false,
    lengths: [],
  };
};

export default function ProductRegistrationFields({ product, onChange, categoryConfigs = [] }) {
  const detectedMode = useMemo(() => {
    if (product.behaviorMode) return product.behaviorMode;
    const text = normalize(`${product.category || ''} ${product.name || ''} ${product.materialType || ''}`);
    if (product.productKind === 'meter' || /5\.8|5\.80|profile|mitir|meter|dherer/.test(text)) {
      return 'meter_cuttable';
    }
    if (product.productKind === 'pipe' || /pipe|tuubo|tubo|plumbing/.test(text)) {
      return 'pipe_cuttable';
    }
    if (product.productKind === 'musbaar' || product.productKind === 'shamato' || /shamato|shamiito|cement|musbaar|miisaan/.test(text)) {
      return 'bulk_weight';
    }
    return 'piece_whole';
  }, [product.behaviorMode, product.category, product.name, product.materialType, product.productKind]);

  const activeMode = product.behaviorMode || detectedMode;
  const bulkSubtype = activeMode === 'bulk_weight' ? detectBulkSubtype(product) : 'other_weight';

  const isTimberCategory = /alwaax|timber|wood|qoryaha|muraale|steeli/i.test(normalize(`${product.category || ''} ${product.name || ''}`));
  const isRoofingCategory = /jiingad|roof|sheet|saqaf|bushan|bacweyne/i.test(normalize(`${product.category || ''} ${product.name || ''}`));

  const activeCategoryConfig = useMemo(() => {
    const preset = defaultCategoryHelperPreset(product.category, product.name);
    const matched = Array.isArray(categoryConfigs)
      ? categoryConfigs.find((cfg) => normalize(cfg?.name) === normalize(product.category))
      : null;
    if (!matched) return preset;
    return {
      icon: preset.icon,
      subtypes: Array.isArray(matched.subtypes) && matched.subtypes.length > 0 ? matched.subtypes : (preset.subtypes || []),
      hasCondition: matched.hasCondition !== undefined ? Boolean(matched.hasCondition) : preset.hasCondition,
      conditions: Array.isArray(matched.conditions) && matched.conditions.length > 0 ? matched.conditions : preset.conditions,
      hasShape: matched.hasShape !== undefined ? Boolean(matched.hasShape) : preset.hasShape,
      shapes: Array.isArray(matched.shapes) && matched.shapes.length > 0 ? matched.shapes : preset.shapes,
      hasLength: matched.hasLength !== undefined ? Boolean(matched.hasLength) : preset.hasLength,
      lengths: Array.isArray(matched.lengths) && matched.lengths.length > 0 ? matched.lengths : (preset.lengths || []),
    };
  }, [categoryConfigs, product.category, product.name]);

  // Smart total-input local states (synced cleanly when product id / mode / subtype changes)
  const initialPackWeight = bulkSubtype === 'shamato'
    ? 50
    : bulkSubtype === 'musbaar'
      ? (Number(product.purchaseUnits?.[0]?.toStock) || 10)
      : (Number(product.purchaseUnits?.[0]?.toStock) || 1);

  const initialStock = Number(product.stockQuantity) || 0;
  const initialCostTotal = initialStock > 0 && Number(product.costPrice) > 0
    ? String(roundMoney(initialStock * Number(product.costPrice)))
    : '';
  const initialSellTotal = initialStock > 0 && Number(product.sellingPrice) > 0
    ? String(roundMoney(initialStock * Number(product.sellingPrice)))
    : '';

  const [packCount, setPackCount] = useState(() => {
    if (activeMode === 'bulk_weight' && initialStock > 0 && initialPackWeight > 0) {
      return String(roundCost(initialStock / initialPackWeight));
    }
    return '';
  });
  const [packWeight, setPackWeight] = useState(String(initialPackWeight));
  const [totalCostInput, setTotalCostInput] = useState(initialCostTotal);
  const [totalSellInput, setTotalSellInput] = useState(initialSellTotal);

  // Sync local total inputs only when opening a different product (edit vs add)
  useEffect(() => {
    const qty = Number(product.stockQuantity) || 0;
    const cp = Number(product.costPrice) || 0;
    const sp = Number(product.sellingPrice) || 0;
    const pWeight = bulkSubtype === 'shamato'
      ? 50
      : bulkSubtype === 'musbaar'
        ? (Number(product.purchaseUnits?.[0]?.toStock) || 10)
        : (Number(product.purchaseUnits?.[0]?.toStock) || 1);

    setPackWeight(String(pWeight));
    if (product._id) {
      setPackCount(qty > 0 && pWeight > 0 ? String(roundCost(qty / pWeight)) : '');
      setTotalCostInput(qty > 0 && cp > 0 ? String(roundMoney(qty * cp)) : '');
      setTotalSellInput(qty > 0 && sp > 0 ? String(roundMoney(qty * sp)) : '');
    }
  }, [product._id]);

  // Quick Category Fududeeyaha helpers (Sub-types, Condition, Shape, Length)
  const [catSubtype, setCatSubtype] = useState(product.materialType || '');
  const [isCustomSubtype, setIsCustomSubtype] = useState(false);
  const [catCondition, setCatCondition] = useState(product.condition || activeCategoryConfig.conditions?.[0] || 'Cusub');
  const [catShape, setCatShape] = useState(product.shape || activeCategoryConfig.shapes?.[0] || '');
  const [catLength, setCatLength] = useState(isTimberCategory ? '' : (product.variantName || ''));

  // Meter-specific states
  const [meterPieceLength, setMeterPieceLength] = useState(() => String(product.pieceLength || 5.8));
  const [meterPieceCount, setMeterPieceCount] = useState(() => {
    const len = Number(product.pieceLength) || 5.8;
    const stock = Number(product.stockQuantity) || 0;
    return stock > 0 ? String(Math.round((stock / len) * 100) / 100) : '10';
  });

  const detectEnabledPipeCutKeys = (saleUnits = []) => {
    if (!Array.isArray(saleUnits) || saleUnits.length === 0) {
      return ['whole', 'half', 'quarter', 'sixth', 'meter'];
    }
    const keys = new Set();
    for (const u of saleUnits) {
      const name = normalize(u.name);
      const fs = Number(u.fromStock);
      if (u.cutKey) {
        keys.add(u.cutKey);
      } else if (name.includes('cm') || name.includes('sentimitir')) {
        keys.add('cm');
      } else if (name.includes('mitir') || name.includes('meter')) {
        keys.add('meter');
      } else if (Math.abs(fs - 1) < 0.001) {
        keys.add('whole');
      } else if (Math.abs(fs - 0.5) < 0.001 || name.includes('1/2') || name.includes('nus')) {
        keys.add('half');
      } else if (Math.abs(fs - 1 / 3) < 0.005 || name.includes('1/3')) {
        keys.add('third');
      } else if (Math.abs(fs - 0.25) < 0.001 || name.includes('1/4') || name.includes('rubuc')) {
        keys.add('quarter');
      } else if (Math.abs(fs - 1 / 6) < 0.005 || name.includes('1/6')) {
        keys.add('sixth');
      } else if (Math.abs(fs - 0.125) < 0.001 || name.includes('1/8')) {
        keys.add('eighth');
      }
    }
    return keys.size > 0 ? Array.from(keys) : ['whole', 'half', 'quarter', 'sixth', 'meter'];
  };

  const [pipeLengthInput, setPipeLengthInput] = useState(() => {
    const len = Number(product.pieceLength || product.dimensions?.length);
    return len > 0 ? String(len) : '';
  });
  const [enabledPipeCutKeys, setEnabledPipeCutKeys] = useState(() => detectEnabledPipeCutKeys(product.saleUnits));

  useEffect(() => {
    setCatSubtype(product.materialType || '');
    setIsCustomSubtype(false);
    setCatCondition(
      product.condition || (activeCategoryConfig.hasCondition ? (activeCategoryConfig.conditions?.[0] || 'Cusub') : '')
    );
    setCatShape(
      product.shape || (activeCategoryConfig.hasShape ? (activeCategoryConfig.shapes?.[0] || '') : '')
    );
    setCatLength(product._id && !isTimberCategory ? (product.variantName || '') : '');
    if (product.pieceLength) setMeterPieceLength(String(product.pieceLength));
    const pipeLen = Number(product.pieceLength || product.dimensions?.length);
    setPipeLengthInput(pipeLen > 0 ? String(pipeLen) : '');
    setEnabledPipeCutKeys(detectEnabledPipeCutKeys(product.saleUnits));
    if (product.stockQuantity && Number(product.pieceLength) > 0) {
      setMeterPieceCount(String(Math.round((Number(product.stockQuantity) / Number(product.pieceLength)) * 100) / 100));
    }
  }, [product._id, product.category]);

  const setField = (key, value) => {
    onChange({ ...product, [key]: value });
  };

  const updateMeterCalculations = ({ nextPieceLength, nextPieceCount, nextCostPerMeter, nextSellPerMeter }) => {
    const len = Number(nextPieceLength !== undefined ? nextPieceLength : meterPieceLength) || 5.8;
    const count = Number(nextPieceCount !== undefined ? nextPieceCount : meterPieceCount) || 0;
    const costM = Number(nextCostPerMeter !== undefined ? nextCostPerMeter : product.costPrice) || 0;
    const sellM = Number(nextSellPerMeter !== undefined ? nextSellPerMeter : product.sellingPrice) || 0;

    if (nextPieceLength !== undefined) setMeterPieceLength(String(nextPieceLength));
    if (nextPieceCount !== undefined) setMeterPieceCount(String(nextPieceCount));

    const totalMeters = roundMoney(len * count);
    onChange({
      ...product,
      behaviorMode: 'meter_cuttable',
      productKind: 'meter',
      pieceLength: len,
      stockUnit: 'Mitir',
      unit: 'Mitir',
      stockQuantity: totalMeters,
      costPrice: costM,
      sellingPrice: sellM,
      stockTracking: 'quantity',
      offcutPolicy: 'none',
      purchaseUnits: [{ name: 'Xabbo', toStock: len }],
      saleUnits: buildMeterSaleUnits(sellM, len),
    });
  };

  // Switch between the Behavior Modes
  const handleModeSwitch = (newMode) => {
    const updates = { ...product, behaviorMode: newMode };
    if (newMode === 'meter_cuttable') {
      const pieceLen = Number(product.pieceLength) > 0 ? Number(product.pieceLength) : 5.8;
      const initialCount = Number(product.stockQuantity) > 0 && pieceLen > 0
        ? Math.round((Number(product.stockQuantity) / pieceLen) * 100) / 100
        : 10;
      const totalMeters = roundMoney(initialCount * pieceLen);
      const sp = Number(product.sellingPrice) || 0;
      setMeterPieceLength(String(pieceLen));
      setMeterPieceCount(String(initialCount));
      updates.productKind = 'meter';
      updates.stockUnit = 'Mitir';
      updates.unit = 'Mitir';
      updates.stockTracking = 'quantity';
      updates.offcutPolicy = 'none';
      updates.pieceLength = pieceLen;
      updates.stockQuantity = totalMeters;
      updates.alertQuantity = updates.alertQuantity && updates.alertQuantity !== 5 ? updates.alertQuantity : 5.8;
      updates.purchaseUnits = [{ name: 'Xabbo', toStock: pieceLen }];
      updates.saleUnits = buildMeterSaleUnits(sp, pieceLen);
    } else if (newMode === 'pipe_cuttable') {
      updates.productKind = 'pipe';
      updates.stockUnit = 'Xabbo';
      updates.unit = 'Xabbo';
      updates.stockTracking = 'quantity';
      updates.offcutPolicy = 'none';
      const initialLen = Number(pipeLengthInput) || 6;
      updates.pieceLength = initialLen;
      updates.minQuantity = 1;
      updates.saleUnits = buildPipeSaleUnits(Number(updates.sellingPrice) || 0, initialLen, enabledPipeCutKeys, 'Xabbo');
    } else if (newMode === 'bulk_weight') {
      const sub = detectBulkSubtype(updates);
      const isMusb = sub === 'musbaar';
      const isSham = sub === 'shamato';
      updates.bulkSubtype = sub;
      updates.productKind = isMusb ? 'musbaar' : isSham ? 'shamato' : 'general';
      updates.stockUnit = 'Kg';
      updates.unit = 'Kg';
      updates.stockTracking = 'quantity';
      updates.offcutPolicy = 'none';
      const pWeight = isSham ? 50 : isMusb ? 10 : 1;
      setPackWeight(String(pWeight));
      if (isSham) {
        const sp = Number(updates.sellingPrice) || 0;
        updates.saleUnits = buildShamatoSaleUnits(sp);
        if (!updates.alertQuantity || updates.alertQuantity === 5) updates.alertQuantity = 50;
      } else if (isMusb) {
        const sp = Number(updates.sellingPrice) || 0;
        updates.saleUnits = buildMusbaarSaleUnits(sp, 10);
        if (!updates.alertQuantity || updates.alertQuantity === 5) updates.alertQuantity = 10;
      } else {
        updates.saleUnits = [
          { name: 'Kg', fromStock: 1, price: Number(updates.sellingPrice) || 0, minQuantity: 1, step: 1 },
        ];
      }
    } else {
      updates.productKind = isTimberCategory ? 'timber' : isRoofingCategory ? 'roofing' : 'general';
      updates.stockUnit = updates.unit && updates.unit !== 'Kg' ? updates.unit : 'Xabbo';
      updates.unit = updates.stockUnit;
      updates.stockTracking = 'quantity';
      updates.offcutPolicy = 'none';
      updates.pieceLength = null;
      updates.saleUnits = [
        { name: updates.stockUnit, fromStock: 1, price: Number(updates.sellingPrice) || 0, minQuantity: 1, step: 1 },
      ];
    }
    onChange(updates);
  };

  function buildShamatoSaleUnits(perKgPrice) {
    const p = Number(perKgPrice) || 0;
    return [
      { name: 'Kg', fromStock: 1, price: roundMoney(p), minQuantity: 1, step: 1 },
      { name: 'Nus Jawaan (25 Kg)', fromStock: 25, price: roundMoney(p * 25), minQuantity: 1, step: 1 },
      { name: 'Jawaan (50 Kg)', fromStock: 50, price: roundMoney(p * 50), minQuantity: 1, step: 1 },
    ];
  }

  function buildMusbaarSaleUnits(perKgPrice, cartonKg = 10) {
    const p = Number(perKgPrice) || 0;
    const ck = Math.max(0.125, Number(cartonKg) || 10);
    return [
      { name: 'Tumin', fromStock: 0.125, price: roundMoney(p * 0.125), minQuantity: 1, step: 1 },
      { name: 'Kg', fromStock: 1, price: roundMoney(p), minQuantity: 0.125, step: 0.125 },
      { name: `Kartoon (${ck} Kg)`, fromStock: ck, price: roundMoney(p * ck), minQuantity: 1, step: 1 },
    ];
  }

  const handleBulkSubtypeSwitch = (sub) => {
    const isSham = sub === 'shamato';
    const isMusb = sub === 'musbaar';
    const nextPackWeight = isSham ? 50 : isMusb ? 10 : Number(packWeight) || 1;
    setPackWeight(String(nextPackWeight));

    const c = Number(packCount) || 0;
    const nextStock = c > 0 ? roundCost(c * nextPackWeight) : Number(product.stockQuantity) || 0;
    const tCost = Number(totalCostInput) || 0;
    const tSell = Number(totalSellInput) || 0;
    const nextCostPerKg = nextStock > 0 && tCost > 0 ? roundCost(tCost / nextStock) : Number(product.costPrice) || 0;
    const nextSellPerKg = nextStock > 0 && tSell > 0 ? roundMoney(tSell / nextStock) : Number(product.sellingPrice) || 0;

    onChange({
      ...product,
      bulkSubtype: sub,
      productKind: isMusb ? 'musbaar' : isSham ? 'shamato' : 'general',
      stockUnit: 'Kg',
      unit: 'Kg',
      stockQuantity: nextStock || '',
      costPrice: nextCostPerKg || '',
      sellingPrice: nextSellPerKg || '',
      alertQuantity: isSham ? 50 : isMusb ? 10 : (product.alertQuantity ?? 5),
      purchaseUnits: isSham
        ? [{ name: 'Jawaan', toStock: 50, costPrice: nextCostPerKg * 50 }]
        : isMusb
          ? [{ name: 'Kartoon', toStock: nextPackWeight, costPrice: nextCostPerKg * nextPackWeight }]
          : [],
      saleUnits: isSham
        ? buildShamatoSaleUnits(nextSellPerKg)
        : isMusb
          ? buildMusbaarSaleUnits(nextSellPerKg, nextPackWeight)
          : [{ name: 'Kg', fromStock: 1, price: nextSellPerKg, minQuantity: Number(product.minQuantity) || 1, step: 1 }],
    });
  };

  // Unified recalculation for Bulk Weight Mode (Shamito / Musbaar / Other)
  const updateBulkCalculations = ({
    nextCount = packCount,
    nextWeight = packWeight,
    nextTotalCost = totalCostInput,
    nextTotalSell = totalSellInput,
    directPerKgSell = null,
    nextMinKg = null,
  }) => {
    setPackCount(nextCount);
    setPackWeight(nextWeight);
    setTotalCostInput(nextTotalCost);

    const effectiveWeight = bulkSubtype === 'shamato' ? 50 : (Number(nextWeight) || 0);
    const countNum = Number(nextCount) || 0;
    const totalStock = countNum > 0 && effectiveWeight > 0 ? roundCost(countNum * effectiveWeight) : Number(product.stockQuantity) || 0;

    const costNum = Number(nextTotalCost);
    const costPerKg = totalStock > 0 && nextTotalCost !== '' && costNum >= 0
      ? roundCost(costNum / totalStock)
      : (Number(product.costPrice) || 0);

    let perKgSell = Number(product.sellingPrice) || 0;
    let resolvedTotalSell = nextTotalSell;
    if (directPerKgSell !== null) {
      perKgSell = Number(directPerKgSell) || 0;
      resolvedTotalSell = totalStock > 0 && directPerKgSell !== '' ? String(roundMoney(perKgSell * totalStock)) : '';
    } else if (totalStock > 0 && nextTotalSell !== '') {
      perKgSell = roundCost(Number(nextTotalSell) / totalStock);
    }
    setTotalSellInput(resolvedTotalSell);

    const minKg = nextMinKg !== null
      ? Number(nextMinKg)
      : (bulkSubtype === 'shamato' ? 1 : bulkSubtype === 'musbaar' ? 0.125 : Number(product.saleUnits?.[0]?.minQuantity) || 1);

    const packName = bulkSubtype === 'shamato' ? 'Jawaan' : bulkSubtype === 'musbaar' ? 'Kartoon' : 'Baakad';
    const purchaseUnits = effectiveWeight > 0
      ? [{ name: packName, toStock: effectiveWeight, costPrice: roundMoney(costPerKg * effectiveWeight) }]
      : [];

    const saleUnits = bulkSubtype === 'shamato'
      ? buildShamatoSaleUnits(perKgSell)
      : bulkSubtype === 'musbaar'
        ? buildMusbaarSaleUnits(perKgSell, effectiveWeight || 10)
        : [{ name: 'Kg', fromStock: 1, price: roundMoney(perKgSell), minQuantity: minKg, step: minKg <= 0.5 ? minKg : 1 }];

    onChange({
      ...product,
      bulkSubtype,
      productKind: bulkSubtype === 'musbaar' ? 'musbaar' : bulkSubtype === 'shamato' ? 'shamato' : 'general',
      stockUnit: 'Kg',
      unit: 'Kg',
      stockQuantity: countNum > 0 && effectiveWeight > 0 ? totalStock : product.stockQuantity,
      costPrice: nextTotalCost !== '' ? costPerKg : product.costPrice,
      sellingPrice: (directPerKgSell !== null || nextTotalSell !== '') ? roundCost(perKgSell) : product.sellingPrice,
      minQuantity: minKg,
      purchaseUnits,
      saleUnits,
    });
  };

  // Unified recalculation for Piece Whole & Pipe modes (Total Cost & Total Selling <-> Unit Price)
  const updatePieceOrPipeCalculations = ({
    nextQty = product.stockQuantity,
    nextTotalCost = totalCostInput,
    nextTotalSell = totalSellInput,
    directUnitSell = null,
    nextUnitName = product.unit || 'Xabbo',
    nextMinQty = null,
    nextPieceLength = undefined,
    nextEnabledKeys = undefined,
  }) => {
    setTotalCostInput(nextTotalCost);

    const qtyNum = Number(nextQty) || 0;
    const costNum = Number(nextTotalCost);
    const unitCost = qtyNum > 0 && nextTotalCost !== '' && costNum >= 0
      ? roundCost(costNum / qtyNum)
      : (Number(product.costPrice) || 0);

    let unitSell = Number(product.sellingPrice) || 0;
    let resolvedTotalSell = nextTotalSell;
    if (directUnitSell !== null) {
      unitSell = Number(directUnitSell) || 0;
      resolvedTotalSell = qtyNum > 0 && directUnitSell !== '' ? String(roundMoney(unitSell * qtyNum)) : '';
    } else if (qtyNum > 0 && nextTotalSell !== '') {
      unitSell = roundCost(Number(nextTotalSell) / qtyNum);
    }
    setTotalSellInput(resolvedTotalSell);

    const resolvedMin = nextMinQty !== null
      ? Number(nextMinQty)
      : activeMode === 'pipe_cuttable'
        ? (Number(product.minQuantity || product.saleUnits?.[0]?.minQuantity) || 1)
        : Number(product.saleUnits?.[0]?.minQuantity || 1);

    const resolvedStep = resolvedMin < 1 ? resolvedMin : 1;
    const pipeLenNum = Number(nextPieceLength !== undefined ? nextPieceLength : (pipeLengthInput || product.pieceLength)) || 6;
    const activeKeys = nextEnabledKeys !== undefined ? nextEnabledKeys : enabledPipeCutKeys;

    const nextSaleUnits = activeMode === 'pipe_cuttable'
      ? buildPipeSaleUnits(unitSell, pipeLenNum, activeKeys, nextUnitName)
      : [
          {
            name: nextUnitName,
            fromStock: 1,
            price: roundMoney(unitSell),
            minQuantity: resolvedMin,
            step: resolvedStep,
          },
        ];

    onChange({
      ...product,
      unit: nextUnitName,
      stockUnit: nextUnitName,
      stockQuantity: nextQty,
      costPrice: nextTotalCost !== '' ? unitCost : product.costPrice,
      sellingPrice: (directUnitSell !== null || nextTotalSell !== '') ? roundCost(unitSell) : product.sellingPrice,
      minQuantity: resolvedMin,
      pieceLength: activeMode === 'pipe_cuttable' ? pipeLenNum : null,
      saleUnits: nextSaleUnits,
      stockTracking: activeMode === 'pipe_cuttable' ? 'quantity' : product.stockTracking,
      offcutPolicy: activeMode === 'pipe_cuttable' ? 'none' : product.offcutPolicy,
    });
  };

  const togglePipeCutKey = (key) => {
    if (key === 'whole') return;
    const nextKeys = enabledPipeCutKeys.includes(key)
      ? enabledPipeCutKeys.filter((k) => k !== key)
      : [...enabledPipeCutKeys, key];
    setEnabledPipeCutKeys(nextKeys);
    updatePieceOrPipeCalculations({
      nextEnabledKeys: nextKeys,
      nextPieceLength: pipeLengthInput,
    });
  };

  const handlePipeLengthChange = (val) => {
    setPipeLengthInput(val);
    updatePieceOrPipeCalculations({
      nextPieceLength: val,
      nextEnabledKeys: enabledPipeCutKeys,
    });
  };

  const applyCategoryHelperName = (sub, cond, shp, len) => {
    const parts = [];
    if (sub) parts.push(sub);
    if (activeCategoryConfig.hasCondition && cond && (isTimberCategory || cond !== 'Cusub' || sub)) {
      parts.push(cond);
    }
    if (activeCategoryConfig.hasShape && shp && shp !== "Kab la'aan") {
      parts.push(shp);
    }
    if (activeCategoryConfig.hasLength && len) {
      parts.push(len);
    }
    const normalizedCondition = String(cond || '').includes('Jacbur') ? 'Celis' : cond;
    onChange({
      ...product,
      materialType: sub,
      condition: activeCategoryConfig.hasCondition ? normalizedCondition : (product.condition || ''),
      shape: activeCategoryConfig.hasShape ? shp : (product.shape || ''),
      variantName: !isTimberCategory && activeCategoryConfig.hasLength ? len : (product.variantName || ''),
      name: parts.join(' ') || product.name || '',
    });
  };

  const qty = Number(product.stockQuantity) || 0;
  const unitCost = Number(product.costPrice) || 0;
  const unitSell = Number(product.sellingPrice) || 0;
  const currentMinQty = Number(product.minQuantity || product.saleUnits?.[0]?.minQuantity) || (activeMode === 'pipe_cuttable' ? 0.25 : bulkSubtype === 'musbaar' ? 0.125 : 1);

  return (
    <div className="product-registration-minimal">
      {/* Main Behavior Modes Header */}
      <div style={{ marginBottom: '14px' }}>
        <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '8px' }}>
          Dooro Nooca Alaabta (4-ta Qaab):
        </div>
        <div className="product-modes-grid">
          <button
            type="button"
            onClick={() => handleModeSwitch('bulk_weight')}
            className={`product-mode-btn ${activeMode === 'bulk_weight' ? 'active-weight' : ''}`}
            style={{
              padding: '8px 6px',
              borderRadius: '9px',
              border: activeMode === 'bulk_weight' ? '2px solid #0284c7' : '1px solid #cbd5e1',
              background: activeMode === 'bulk_weight' ? '#f0f9ff' : '#ffffff',
              color: activeMode === 'bulk_weight' ? '#0369a1' : '#475569',
              cursor: 'pointer',
              textAlign: 'center',
            }}
          >
            <div className="mode-btn-title" style={{ fontWeight: 800, fontSize: '12px', whiteSpace: 'nowrap' }}>⚖️ 1. Miisaan</div>
            <div className="mode-btn-sub" style={{ fontSize: '10px', marginTop: '2px', opacity: 0.85, whiteSpace: 'nowrap' }}>Shamito, Musbaar (Kg)</div>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('piece_whole')}
            className={`product-mode-btn ${activeMode === 'piece_whole' ? 'active-piece' : ''}`}
            style={{
              padding: '8px 6px',
              borderRadius: '9px',
              border: activeMode === 'piece_whole' ? '2px solid #059669' : '1px solid #cbd5e1',
              background: activeMode === 'piece_whole' ? '#ecfdf5' : '#ffffff',
              color: activeMode === 'piece_whole' ? '#047857' : '#475569',
              cursor: 'pointer',
              textAlign: 'center',
            }}
          >
            <div className="mode-btn-title" style={{ fontWeight: 800, fontSize: '12px', whiteSpace: 'nowrap' }}>📦 2. Xabbo Dhan</div>
            <div className="mode-btn-sub" style={{ fontSize: '10px', marginTop: '2px', opacity: 0.85, whiteSpace: 'nowrap' }}>Alwaax, Jiingad, Qalab</div>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('meter_cuttable')}
            className={`product-mode-btn ${activeMode === 'meter_cuttable' ? 'active-meter' : ''}`}
            style={{
              padding: '8px 6px',
              borderRadius: '9px',
              border: activeMode === 'meter_cuttable' ? '2px solid #2563eb' : '1px solid #cbd5e1',
              background: activeMode === 'meter_cuttable' ? '#eff6ff' : '#ffffff',
              color: activeMode === 'meter_cuttable' ? '#1d4ed8' : '#475569',
              cursor: 'pointer',
              textAlign: 'center',
            }}
          >
            <div className="mode-btn-title" style={{ fontWeight: 800, fontSize: '12px', whiteSpace: 'nowrap' }}>📏 3. Mitir (5.8m &amp; cm)</div>
            <div className="mode-btn-sub" style={{ fontSize: '10px', marginTop: '2px', opacity: 0.85, whiteSpace: 'nowrap' }}>Profile, Bir, Fiilo</div>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('pipe_cuttable')}
            className={`product-mode-btn ${activeMode === 'pipe_cuttable' ? 'active-pipe' : ''}`}
            style={{
              padding: '8px 6px',
              borderRadius: '9px',
              border: activeMode === 'pipe_cuttable' ? '2px solid #7c3aed' : '1px solid #cbd5e1',
              background: activeMode === 'pipe_cuttable' ? '#f5f3ff' : '#ffffff',
              color: activeMode === 'pipe_cuttable' ? '#6d28d9' : '#475569',
              cursor: 'pointer',
              textAlign: 'center',
            }}
          >
            <div className="mode-btn-title" style={{ fontWeight: 800, fontSize: '12px', whiteSpace: 'nowrap' }}>✂️ 4. Tuubo (&lt; 1 Jarid)</div>
            <div className="mode-btn-sub" style={{ fontSize: '10px', marginTop: '2px', opacity: 0.85, whiteSpace: 'nowrap' }}>1/8, 1/4, 1/2 Tuubo</div>
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* MODE 1: BULK WEIGHT (SHAMITO / MUSBAAR / MIISAAN KALE)   */}
      {/* ======================================================== */}
      {activeMode === 'bulk_weight' && (
        <>
          <div className="product-subtype-chips" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '14px' }}>
            {[
              { id: 'shamato', title: '🧱 Shamito', sub: 'Jawaan = 50 Kg · Min 1 Kg' },
              { id: 'musbaar', title: '🔩 Musbaar', sub: 'Kartoon = 10 Kg · Min 1/8 Kg' },
              { id: 'other_weight', title: '⚖️ Miisaan Kale', sub: 'Alaab Kg kale' },
            ].map((item) => {
              const selected = bulkSubtype === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleBulkSubtypeSwitch(item.id)}
                  style={{
                    padding: '8px',
                    borderRadius: '8px',
                    border: selected ? '2px solid #0369a1' : '1px solid #cbd5e1',
                    background: selected ? '#e0f2fe' : '#f8fafc',
                    color: selected ? '#0c4a6e' : '#475569',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '12.5px' }}>{item.title}</div>
                  <div style={{ fontSize: '10.5px', marginTop: '2px', opacity: 0.85 }}>{item.sub}</div>
                </button>
              );
            })}
          </div>

          <div className="form-group">
            <label className="form-label">Magaca Alaabta / Product Name *</label>
            <input
              className="form-input"
              type="text"
              value={product.name || ''}
              onChange={(e) => setField('name', e.target.value)}
              placeholder={
                bulkSubtype === 'shamato'
                  ? 'Tusaale: Shamato Cad, Shamito Dambar...'
                  : bulkSubtype === 'musbaar'
                    ? 'Tusaale: Musbaar 3 inch, Musbaar 4 inch...'
                    : 'Tusaale: Saliid, Silig...'
              }
              required
            />
          </div>

          {/* Step 1: Quantity Brought & Pack Size & Stock Alert */}
          <div className="product-form-grid" style={{ display: 'grid', gridTemplateColumns: bulkSubtype === 'shamato' ? '1fr 1fr' : '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-group">
              <label className="form-label">
                {bulkSubtype === 'shamato'
                  ? 'Immisa Jawaan la keenay? *'
                  : bulkSubtype === 'musbaar'
                    ? 'Immisa Kartoon la keenay? *'
                    : 'Tirada Baakadda / Jawaanka *'}
              </label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="any"
                placeholder={bulkSubtype === 'shamato' ? '10' : '5'}
                value={packCount}
                onChange={(e) => updateBulkCalculations({ nextCount: e.target.value })}
                required={!product._id}
              />
              {qty > 0 && (
                <div style={{ fontSize: '11.5px', color: '#0369a1', fontWeight: 700, marginTop: '4px' }}>
                  = {qty} Kg ({bulkSubtype === 'shamato' ? '1 Jawaan = 50 Kg' : `1 ${bulkSubtype === 'musbaar' ? 'Kartoon' : 'Baakad'} = ${packWeight} Kg`})
                </div>
              )}
            </div>

            {bulkSubtype !== 'shamato' && (
              <div className="form-group">
                <label className="form-label">
                  {bulkSubtype === 'musbaar' ? 'Kg Kartoonkiiba (Default 10 Kg)' : 'Kg Halkii Baakad'}
                </label>
                <input
                  className="form-input"
                  type="number"
                  min="0.125"
                  step="any"
                  value={packWeight}
                  onChange={(e) => updateBulkCalculations({ nextWeight: e.target.value })}
                  required
                />
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Stock Alert (Digniinta Kg) *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="any"
                value={product.alertQuantity ?? (bulkSubtype === 'shamato' ? 50 : 10)}
                onChange={(e) => setField('alertQuantity', e.target.value)}
                required
              />
            </div>
          </div>

          {/* Step 2: Total Cost & Selling Price */}
          <div className="product-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-group">
              <label className="form-label">Dhammaan inta laga soo bixiyay ($) *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                placeholder={bulkSubtype === 'shamato' ? '80.00' : '50.00'}
                value={totalCostInput}
                onChange={(e) => updateBulkCalculations({ nextTotalCost: e.target.value })}
                required={!product._id}
              />
              {unitCost > 0 && (
                <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px' }}>
                  1 Kg: <strong>${formatSmart(unitCost, 4)}</strong> • 1 {bulkSubtype === 'shamato' ? 'Jawaan' : 'Kartoon'}: <strong>${formatSmart(unitCost * (bulkSubtype === 'shamato' ? 50 : Number(packWeight) || 1))}</strong>
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Wadarta inta lagu gadayo ($)</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                placeholder={bulkSubtype === 'shamato' ? '125.00' : '80.00'}
                value={totalSellInput}
                onChange={(e) => updateBulkCalculations({ nextTotalSell: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Qiimaha 1 Kg lagu gado ($/Kg) *</label>
              <input
                className="form-input"
                type="number"
                min="0.001"
                step="any"
                placeholder="0.25"
                value={product.sellingPrice ?? ''}
                onChange={(e) => updateBulkCalculations({ directPerKgSell: e.target.value })}
                required
              />
            </div>
          </div>

          {/* Min Sale Display / Selector */}
          {bulkSubtype === 'shamato' && (
            <div style={{ background: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: '8px', padding: '10px 12px', fontSize: '12px', color: '#0369a1' }}>
              <div style={{ fontWeight: 800, marginBottom: '4px' }}>
                Qaybaha Iibka Shamitada (POS) &amp; Ugu Yaraan (Min Sale: 1 Kg):
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <span>• <strong>1 Kg (Ugu yar):</strong> ${formatSmart(unitSell)}</span>
                <span>• <strong>Nus Jawaan (25 Kg):</strong> ${formatSmart(unitSell * 25)}</span>
                <span>• <strong>Jawaan Buuxa (50 Kg):</strong> ${formatSmart(unitSell * 50)}</span>
              </div>
            </div>
          )}

          {bulkSubtype === 'musbaar' && (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '10px 12px', fontSize: '12px', color: '#92400e' }}>
              <div style={{ fontWeight: 800, marginBottom: '4px' }}>
                Qaybaha Iibka Musbaarka (Min Sale: 1/8 Kg = 1 Tumin):
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <span>• <strong>1 Tumin (1/8 Kg = 0.125 Kg):</strong> ${formatSmart(unitSell * 0.125)}</span>
                <span>• <strong>1 Kg:</strong> ${formatSmart(unitSell)}</span>
                <span>• <strong>1 Kartoon ({packWeight || 10} Kg):</strong> ${formatSmart(unitSell * (Number(packWeight) || 10))}</span>
              </div>
            </div>
          )}

          {bulkSubtype === 'other_weight' && (
            <div className="form-group">
              <label className="form-label">Ugu yaraan inta la gadi karo (Min Kg)</label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  { label: '1/8 Kg (0.125)', val: 0.125 },
                  { label: '1/4 Kg (0.25)', val: 0.25 },
                  { label: '1/2 Kg (0.5)', val: 0.5 },
                  { label: '1 Kg', val: 1 },
                ].map((chip) => {
                  const selected = Math.abs(currentMinQty - chip.val) < 0.0001;
                  return (
                    <button
                      key={chip.val}
                      type="button"
                      onClick={() => updateBulkCalculations({ nextMinKg: chip.val })}
                      style={{
                        padding: '5px 10px',
                        fontSize: '12px',
                        fontWeight: selected ? 700 : 500,
                        background: selected ? '#0284c7' : '#f1f5f9',
                        color: selected ? '#ffffff' : '#334155',
                        border: `1px solid ${selected ? '#0284c7' : '#cbd5e1'}`,
                        borderRadius: '6px',
                        cursor: 'pointer',
                      }}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <SmartSummaryStrip
            unitLabel="Kg"
            costPerUnit={unitCost}
            sellingPerUnit={unitSell}
            totalQty={qty}
            minSaleText={
              bulkSubtype === 'shamato'
                ? '1 Kg (iyo Nus Jawaan 25 Kg / Jawaan 50 Kg)'
                : bulkSubtype === 'musbaar'
                  ? '1/8 Kg (1 Tumin = 0.125 Kg)'
                  : `${currentMinQty} Kg`
            }
            extraLine={`Stock: ${qty} Kg • Alert: ${product.alertQuantity ?? 5} Kg`}
          />
        </>
      )}

      {/* ======================================================== */}
      {/* MODE 2: PIECE WHOLE (ALWAAX, JIINGAD, QALAB DHAN)        */}
      {/* ======================================================== */}
      {activeMode === 'piece_whole' && (
        <>
          {(activeCategoryConfig.subtypes?.length > 0 || activeCategoryConfig.hasCondition || activeCategoryConfig.hasShape || activeCategoryConfig.hasLength || product.category) && (
            <div style={{ background: isRoofingCategory ? '#fdf4ff' : '#f8fafc', padding: '12px', borderRadius: '10px', border: `1px solid ${isRoofingCategory ? '#f0abfc' : '#e2e8f0'}`, marginBottom: '12px' }}>
              <div style={{ fontWeight: 700, fontSize: '12.5px', color: isRoofingCategory ? '#86198f' : '#1e293b', marginBottom: '8px' }}>
                {activeCategoryConfig.icon} Fududeeyaha {product.category || 'Alaabta'} (Dooro si magacu toos u qormo):
              </div>
              <div className="product-helper-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                {activeCategoryConfig.subtypes?.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <select
                      className="form-select"
                      value={isCustomSubtype ? '__custom__' : catSubtype}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsCustomSubtype(true);
                        } else {
                          setIsCustomSubtype(false);
                          setCatSubtype(e.target.value);
                          applyCategoryHelperName(e.target.value, catCondition, catShape, catLength);
                        }
                      }}
                    >
                      <option value="">Dooro nooca {product.category || 'alaabta'}...</option>
                      {activeCategoryConfig.subtypes.map((t) => <option key={t} value={t}>{t}</option>)}
                      <option value="__custom__">➕ Qor nooc kale...</option>
                    </select>
                    {isCustomSubtype && (
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Qor nooca cusub..."
                        value={catSubtype}
                        autoFocus
                        onChange={(e) => {
                          setCatSubtype(e.target.value);
                          applyCategoryHelperName(e.target.value, catCondition, catShape, catLength);
                        }}
                        style={{ height: '36px', fontSize: '13px' }}
                      />
                    )}
                  </div>
                ) : (
                  <input
                    type="text"
                    className="form-input"
                    placeholder={`Nooca hoose (Sub-type ee ${product.category || 'alaabta'})...`}
                    value={catSubtype}
                    onChange={(e) => {
                      setCatSubtype(e.target.value);
                      applyCategoryHelperName(e.target.value, catCondition, catShape, catLength);
                    }}
                    style={{ height: '40px', fontSize: '13px' }}
                  />
                )}

                {activeCategoryConfig.hasCondition && (
                  <select
                    className="form-select"
                    value={catCondition}
                    onChange={(e) => {
                      setCatCondition(e.target.value);
                      applyCategoryHelperName(catSubtype, e.target.value, catShape, catLength);
                    }}
                  >
                    {(activeCategoryConfig.conditions?.length > 0 ? activeCategoryConfig.conditions : ['Cusub', 'Celis']).map((c) => (
                      <option key={c} value={c}>
                        {c === 'Cusub' ? 'Cusub (New)' : c === 'Celis' ? 'Celis (Used)' : c}
                      </option>
                    ))}
                  </select>
                )}

                {activeCategoryConfig.hasShape && activeCategoryConfig.shapes?.length > 0 && (
                  <select
                    className="form-select"
                    value={catShape}
                    onChange={(e) => {
                      setCatShape(e.target.value);
                      applyCategoryHelperName(catSubtype, catCondition, e.target.value, catLength);
                    }}
                  >
                    {activeCategoryConfig.shapes.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                )}

                {activeCategoryConfig.hasLength && (
                  activeCategoryConfig.lengths && activeCategoryConfig.lengths.length > 0 ? (
                    <select
                      className="form-select"
                      value={catLength}
                      onChange={(e) => {
                        setCatLength(e.target.value);
                        applyCategoryHelperName(catSubtype, catCondition, catShape, e.target.value);
                      }}
                    >
                      <option value="">Dooro Cabbirka / Dhererka...</option>
                      {activeCategoryConfig.lengths.map((l) => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      className="form-input"
                      type="text"
                      placeholder="Dhererka / Cabbirka (tusaale: 4 mitir)"
                      value={catLength}
                      onChange={(e) => {
                        setCatLength(e.target.value);
                        applyCategoryHelperName(catSubtype, catCondition, catShape, e.target.value);
                      }}
                    />
                  )
                )}
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Magaca Alaabta / Product Name *</label>
            <input
              className="form-input"
              type="text"
              value={product.name || ''}
              onChange={(e) => setField('name', e.target.value)}
              placeholder="Tusaale: Alwaax Muraale, Jiingad Cad, Bir 12mm..."
              required
            />
          </div>

          <div className="product-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-group">
              <label className="form-label">Inta la keenay (Tirada) *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="1"
                placeholder="10"
                value={product.stockQuantity ?? ''}
                onChange={(e) => updatePieceOrPipeCalculations({ nextQty: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Qiyaasta (Unit)</label>
              <select
                className="form-select"
                value={product.unit || 'Xabbo'}
                onChange={(e) => updatePieceOrPipeCalculations({ nextUnitName: e.target.value })}
              >
                <option value="Xabbo">Xabbo</option>
                <option value="Sheet">Sheet (Jiingad)</option>
                <option value="Kiish">Kiish</option>
                <option value="Kartoon">Kartoon</option>
                <option value="Baaldi">Baaldi</option>
                <option value="Litar">Litar</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Stock Alert (Digniin) *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="any"
                value={product.alertQuantity ?? 5}
                onChange={(e) => setField('alertQuantity', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="product-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-group">
              <label className="form-label">Dhammaan inta laga soo bixiyay ($) *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                placeholder="10.00"
                value={totalCostInput}
                onChange={(e) => updatePieceOrPipeCalculations({ nextTotalCost: e.target.value })}
                required={!product._id}
              />
              {unitCost > 0 && (
                <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px' }}>
                  Halkii {product.unit || 'Xabbo'}: <strong>${formatSmart(unitCost)}</strong>
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Wadarta inta lagu gadayo ($)</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                placeholder="20.00"
                value={totalSellInput}
                onChange={(e) => updatePieceOrPipeCalculations({ nextTotalSell: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Halkii {product.unit || 'Xabbo'} lagu gado ($) *</label>
              <input
                className="form-input"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="2.00"
                value={product.sellingPrice ?? ''}
                onChange={(e) => updatePieceOrPipeCalculations({ directUnitSell: e.target.value })}
                required
              />
            </div>
          </div>

          <SmartSummaryStrip
            unitLabel={product.unit || 'Xabbo'}
            costPerUnit={unitCost}
            sellingPerUnit={unitSell}
            totalQty={qty}
            minSaleText={`1 ${product.unit || 'Xabbo'} (Wax ka yar malahan)`}
            extraLine={`Stock: ${qty} ${product.unit || 'Xabbo'} • Alert: ${product.alertQuantity ?? 5}`}
          />
        </>
      )}

      {/* ======================================================== */}
      {/* MODE 3: METER CUTTABLE (5.8m, PROFILE, BIR, CM & MITIR)   */}
      {/* ======================================================== */}
      {activeMode === 'meter_cuttable' && (
        <>
          {(activeCategoryConfig.subtypes?.length > 0 || activeCategoryConfig.hasCondition || activeCategoryConfig.hasShape || activeCategoryConfig.hasLength || product.category) && (
            <div style={{ background: '#eff6ff', padding: '12px', borderRadius: '10px', border: '1px solid #bfdbfe', marginBottom: '12px' }}>
              <div style={{ fontWeight: 700, fontSize: '12.5px', color: '#1e40af', marginBottom: '8px' }}>
                {activeCategoryConfig.icon} Fududeeyaha {product.category || 'Alaabta'} (Dooro si magacu toos u qormo):
              </div>
              <div className="product-helper-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '8px' }}>
                {activeCategoryConfig.subtypes?.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <select
                      className="form-select"
                      value={isCustomSubtype ? '__custom__' : catSubtype}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsCustomSubtype(true);
                        } else {
                          setIsCustomSubtype(false);
                          setCatSubtype(e.target.value);
                          applyCategoryHelperName(e.target.value, catCondition, catShape, catLength);
                        }
                      }}
                    >
                      <option value="">Dooro nooca {product.category || 'alaabta'}...</option>
                      {activeCategoryConfig.subtypes.map((t) => <option key={t} value={t}>{t}</option>)}
                      <option value="__custom__">➕ Qor nooc kale...</option>
                    </select>
                    {isCustomSubtype && (
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Qor nooca cusub..."
                        value={catSubtype}
                        autoFocus
                        onChange={(e) => {
                          setCatSubtype(e.target.value);
                          applyCategoryHelperName(e.target.value, catCondition, catShape, catLength);
                        }}
                        style={{ height: '36px', fontSize: '13px' }}
                      />
                    )}
                  </div>
                ) : (
                  <input
                    type="text"
                    className="form-input"
                    placeholder={`Nooca hoose (Sub-type ee ${product.category || 'alaabta'})...`}
                    value={catSubtype}
                    onChange={(e) => {
                      setCatSubtype(e.target.value);
                      applyCategoryHelperName(e.target.value, catCondition, catShape, catLength);
                    }}
                    style={{ height: '40px', fontSize: '13px' }}
                  />
                )}

                {activeCategoryConfig.hasCondition && (
                  <select
                    className="form-select"
                    value={catCondition}
                    onChange={(e) => {
                      setCatCondition(e.target.value);
                      applyCategoryHelperName(catSubtype, e.target.value, catShape, catLength);
                    }}
                  >
                    {(activeCategoryConfig.conditions?.length > 0 ? activeCategoryConfig.conditions : ['Cusub', 'Celis']).map((c) => (
                      <option key={c} value={c}>
                        {c === 'Cusub' ? 'Cusub (New)' : c === 'Celis' ? 'Celis (Used)' : c}
                      </option>
                    ))}
                  </select>
                )}

                {activeCategoryConfig.hasShape && activeCategoryConfig.shapes?.length > 0 && (
                  <select
                    className="form-select"
                    value={catShape}
                    onChange={(e) => {
                      setCatShape(e.target.value);
                      applyCategoryHelperName(catSubtype, catCondition, e.target.value, catLength);
                    }}
                  >
                    {activeCategoryConfig.shapes.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Magaca Alaabta (Profile, Bir, Fiilo...) *</label>
            <input
              className="form-input"
              type="text"
              value={product.name || ''}
              onChange={(e) => setField('name', e.target.value)}
              placeholder="Tusaale: Aluminium Profile 5.8m, Tiir Bir ah, Fiilo..."
              required
            />
          </div>

          <div className="product-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-group">
              <label className="form-label">Dhererka 1-da Xabbo (Mitir) *</label>
              <input
                className="form-input"
                type="number"
                min="0.1"
                step="any"
                placeholder="5.80"
                value={meterPieceLength}
                onChange={(e) => updateMeterCalculations({ nextPieceLength: e.target.value })}
                required
              />
              <span style={{ fontSize: '11px', color: '#64748b' }}>Tusaale: 5.80 mitir</span>
            </div>

            <div className="form-group">
              <label className="form-label">Immisa Xabbo la keenay? *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="any"
                placeholder="10"
                value={meterPieceCount}
                onChange={(e) => updateMeterCalculations({ nextPieceCount: e.target.value })}
                required
              />
              {qty > 0 && (
                <div style={{ fontSize: '11.5px', color: '#1d4ed8', fontWeight: 700, marginTop: '4px' }}>
                  = {qty} Mitir ({meterPieceCount} xabbo × {meterPieceLength}m)
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Stock Alert (Mitir) *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="any"
                value={product.alertQuantity ?? 5.8}
                onChange={(e) => setField('alertQuantity', e.target.value)}
                required
              />
              <span style={{ fontSize: '11px', color: '#64748b' }}>Digniinta marka uu ka yaraado</span>
            </div>
          </div>

          <div className="product-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div className="form-group">
              <label className="form-label">Qiimaha Soo-iibka ee 1-da Mitir ($) *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="any"
                placeholder="1.20"
                value={product.costPrice ?? ''}
                onChange={(e) => updateMeterCalculations({ nextCostPerMeter: e.target.value })}
                required
              />
              {unitCost > 0 && (
                <div style={{ fontSize: '11px', color: '#64748b', marginTop: '3px' }}>
                  1 Xabbo soo-iibkeed = ${roundMoney(unitCost * Number(meterPieceLength || 5.8)).toFixed(2)}
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Qiimaha Iibka ee 1-da Mitir ($) *</label>
              <input
                className="form-input"
                type="number"
                min="0.01"
                step="any"
                placeholder="2.00"
                value={product.sellingPrice ?? ''}
                onChange={(e) => updateMeterCalculations({ nextSellPerMeter: e.target.value })}
                required
              />
              {unitSell > 0 && (
                <div style={{ fontSize: '11px', color: '#15803d', fontWeight: 700, marginTop: '3px' }}>
                  1 Xabbo ({meterPieceLength}m) = ${roundMoney(unitSell * Number(meterPieceLength || 5.8)).toFixed(2)}
                </div>
              )}
            </div>
          </div>

          {/* Quick Pricing Breakdown Preview Banner */}
          {unitSell > 0 && (
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '10px 14px', marginBottom: '14px' }}>
              <div style={{ fontSize: '11.5px', fontWeight: 800, color: '#334155', marginBottom: '6px' }}>
                Xisaabinta Tooska ah ee Cabbirrada (Iibka / POS):
              </div>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px', color: '#1e40af' }}>
                <span>• <strong>Xabbo Dhan ({meterPieceLength}m):</strong> ${roundMoney(unitSell * Number(meterPieceLength || 5.8)).toFixed(2)}</span>
                <span>• <strong>1 Mitir:</strong> ${unitSell.toFixed(2)}</span>
                <span>• <strong>80 cm:</strong> ${roundMoney(unitSell * 0.8).toFixed(2)}</span>
                <span>• <strong>50 cm:</strong> ${roundMoney(unitSell * 0.5).toFixed(2)}</span>
                <span>• <strong>20 cm:</strong> ${roundMoney(unitSell * 0.2).toFixed(2)}</span>
              </div>
            </div>
          )}

          <SmartSummaryStrip
            unitLabel="Mitir"
            costPerUnit={unitCost}
            sellingPerUnit={unitSell}
            totalQty={qty}
            minSaleText="Centimeter (cm) / Mitir (m) / Xabbo Dhan"
            extraLine={`Wadarta Stock-ga: ${qty} Mitir (${meterPieceCount} xabbo × ${meterPieceLength}m) • Digniin: ${product.alertQuantity ?? 5.8}m`}
          />
        </>
      )}

      {/* ======================================================== */}
      {/* MODE 4: PIPE CUTTABLE (TUUBO - LAGA GADI KARO < 1)       */}
      {/* ======================================================== */}
      {activeMode === 'pipe_cuttable' && (
        <>
          <div className="form-group">
            <label className="form-label">Magaca Tuubada / Pipe Name *</label>
            <input
              className="form-input"
              type="text"
              value={product.name || ''}
              onChange={(e) => setField('name', e.target.value)}
              placeholder="Tusaale: Tuubo PVC 1 inch, Tuubo Biyo..."
              required
            />
          </div>

          <div className="product-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-group">
              <label className="form-label">Inta Xabbo Tuubo la keenay *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="any"
                placeholder="Tusaale: 4"
                value={product.stockQuantity ?? ''}
                onChange={(e) => updatePieceOrPipeCalculations({ nextQty: e.target.value, nextUnitName: product.unit || 'Xabbo' })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Dhererka 1-da Tubo (Mitir) *</label>
              <input
                className="form-input"
                type="number"
                min="0.1"
                step="any"
                placeholder="Tusaale: 6 (ama 4, 5.8...)"
                value={pipeLengthInput}
                onChange={(e) => handlePipeLengthChange(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Stock Alert (Digniin) *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="any"
                value={product.alertQuantity ?? 5}
                onChange={(e) => setField('alertQuantity', e.target.value)}
                required
              />
            </div>
          </div>

          {/* Live calculation banner for total meters */}
          {Number(product.stockQuantity) > 0 && Number(pipeLengthInput) > 0 && (
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '8px 12px', marginBottom: '10px', fontSize: '12.5px', color: '#166534', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
              <span>📏 <strong>Wadarta Mitirka Guud ee la keenay:</strong></span>
              <span style={{ fontWeight: 800, fontSize: '14px' }}>
                {product.stockQuantity} Xabbo × {pipeLengthInput}m = {(Number(product.stockQuantity) * Number(pipeLengthInput)).toFixed(2)} Mitir
              </span>
            </div>
          )}

          <div className="product-form-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
            <div className="form-group">
              <label className="form-label">Dhammaan inta laga soo bixiyay ($) *</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                placeholder="60.00"
                value={totalCostInput}
                onChange={(e) => updatePieceOrPipeCalculations({ nextTotalCost: e.target.value, nextUnitName: product.unit || 'Xabbo' })}
                required={!product._id}
              />
              {unitCost > 0 && (
                <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px' }}>
                  1 Tuubo: <strong>${formatSmart(unitCost)}</strong>
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Wadarta inta lagu gadayo ($)</label>
              <input
                className="form-input"
                type="number"
                min="0"
                step="0.01"
                placeholder="100.00"
                value={totalSellInput}
                onChange={(e) => updatePieceOrPipeCalculations({ nextTotalSell: e.target.value, nextUnitName: product.unit || 'Xabbo' })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Qiimaha 1 Tuubo ($) *</label>
              <input
                className="form-input"
                type="number"
                min="0.01"
                step="0.01"
                placeholder="5.00"
                value={product.sellingPrice ?? ''}
                onChange={(e) => updatePieceOrPipeCalculations({ directUnitSell: e.target.value, nextUnitName: product.unit || 'Xabbo' })}
                required
              />
            </div>
          </div>

          {/* Interactive Cut Units Selection for Tuubo */}
          <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: '10px', padding: '12px', marginBottom: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 800, color: '#5b21b6' }}>
                ✂️ Dooro Cutubyada Iibka ee Tuubadan (Wax ku dar / Ka saar):
              </div>
              <div style={{ fontSize: '11px', color: '#7c3aed' }}>
                Guji cutubka si aad u daarto ama u damiso
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '8px', marginBottom: '10px' }}>
              {PIPE_CUT_DEFINITIONS.map((def) => {
                const isSelected = enabledPipeCutKeys.includes(def.key);
                const L = Number(pipeLengthInput) > 0 ? Number(pipeLengthInput) : 6;
                const unitPrice = def.isCm
                  ? roundMoney((unitSell / L) * 0.01)
                  : def.isMeter
                    ? roundMoney(unitSell / L)
                    : roundMoney(unitSell * def.fraction);
                const lengthDesc = def.isCm
                  ? '1 cm'
                  : def.isMeter
                    ? '1.00 m'
                    : `${(L * def.fraction).toFixed(2)} m`;

                return (
                  <button
                    key={def.key}
                    type="button"
                    onClick={() => togglePipeCutKey(def.key)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: isSelected ? '2px solid #7c3aed' : '1px dashed #cbd5e1',
                      background: isSelected ? '#ffffff' : '#f8fafc',
                      color: isSelected ? '#4c1d95' : '#94a3b8',
                      cursor: def.key === 'whole' ? 'default' : 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                      boxShadow: isSelected ? '0 1px 3px rgba(124, 58, 237, 0.1)' : 'none',
                    }}
                    title={def.key === 'whole' ? 'Cutubka aasaasiga ah lama damin karo' : 'Guji si aad u daarto ama u damiso'}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: '2px' }}>
                      <span style={{ fontWeight: 800, fontSize: '12px' }}>
                        {isSelected ? '☑️' : '◻️'} {def.label}
                      </span>
                      {isSelected && (
                        <span style={{ fontSize: '9.5px', background: '#ede9fe', color: '#6d28d9', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>
                          Active
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '11px', color: isSelected ? '#64748b' : '#94a3b8' }}>
                      Dhererka: <strong>{lengthDesc}</strong>
                    </div>
                    {unitSell > 0 && isSelected && (
                      <div style={{ fontSize: '12px', fontWeight: 800, color: '#059669', marginTop: '2px' }}>
                        ${formatSmart(unitPrice, def.isCm ? 4 : 2)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div style={{ fontSize: '11px', color: '#6d28d9', background: '#ede9fe', padding: '6px 10px', borderRadius: '6px' }}>
              💡 <strong>Xusuusin:</strong> Kaliya cutubyada aad halkan ku calaamaysid (Active) ayaa u soo bixi doona qasbiyaha shaashadda POS marka uu iibinayo tuubadan.
            </div>
          </div>

          <SmartSummaryStrip
            unitLabel={product.unit || 'Xabbo'}
            costPerUnit={unitCost}
            sellingPerUnit={unitSell}
            totalQty={qty}
            minSaleText={
              enabledPipeCutKeys.includes('cm')
                ? 'Sentimitir (cm)'
                : enabledPipeCutKeys.includes('meter')
                  ? 'Mitir (m)'
                  : enabledPipeCutKeys.includes('eighth')
                    ? '1/8 Tuubo'
                    : enabledPipeCutKeys.includes('sixth')
                      ? '1/6 Tuubo'
                      : enabledPipeCutKeys.includes('quarter')
                        ? '1/4 Tuubo'
                        : enabledPipeCutKeys.includes('half')
                          ? '1/2 Tuubo'
                          : '1 Tuubo Dhan'
            }
            extraLine={`Stock: ${qty} ${product.unit || 'Xabbo'}${Number(pipeLengthInput) > 0 ? ` (${(qty * Number(pipeLengthInput)).toFixed(2)}m)` : ''} • Alert: ${product.alertQuantity ?? 5}`}
          />
        </>
      )}
    </div>
  );
}
