const Product = require('../models/Product');
const Qandal = require('../models/Qandal');
const ProductCategory = require('../models/ProductCategory');
const StockRestockLog = require('../models/StockRestockLog');
const { validateProductConfiguration, resolveProductKind, isTimberProduct } = require('../utils/inventoryRules');
const {
  isPieceTracked,
  normalizePieceLengths,
  receiveStockPieces,
  syncProductStockPieces,
  consumeProductStock,
  getProductStockPieces,
} = require('../utils/stockPieceLedger');

const defaultCategories = ['Metals and Metal Hardware', 'Timber and Wood', 'Roofing Sheets (Jiingado)', 'Pipes and Plumbing Accessories', 'Cement and Construction Powders', 'Paint and Finishing Materials', 'General Construction Materials', 'Other Materials'];

const CATEGORY_ALIAS_GROUPS = [
  ['Cement and Construction Powders', 'Shamiito', 'Shamito', 'Shamiito & Budada'],
  ['Metals and Metal Hardware', 'Biraha', 'Musbaar', 'Biraha & Musbaar'],
  ['Timber and Wood', 'Alwaax', 'Qoryaha'],
  ['Roofing Sheets (Jiingado)', 'Jiingado', 'Jiingad'],
  ['Pipes and Plumbing Accessories', 'Tuubooyin', 'Tuubo'],
  ['Paint and Finishing Materials', 'Rinji'],
  ['General Construction Materials', 'Qalab Guud', 'Qalabka Dhismaha', 'Guud'],
  ['Other Materials', 'Kale', 'Alaab Kale'],
];

const resolveCategoryAliases = (category) => {
  const normalized = String(category || '').trim().toLowerCase();
  if (!normalized) return [];
  const matchedGroup = CATEGORY_ALIAS_GROUPS.find((group) =>
    group.some((alias) => alias.toLowerCase() === normalized)
  );
  return matchedGroup
    ? matchedGroup.map((alias) => alias.toLowerCase())
    : [normalized];
};

const sanitizeStringList = (list = []) => {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const item of list) {
    const clean = String(item || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }
  return result;
};

const defaultCategoryPreset = (categoryName = '') => {
  const name = String(categoryName || '').trim().toLowerCase();
  if (/timber|alwaax|wood|qoryaha/.test(name)) {
    return {
      subtypes: ['Muraale', 'Steeli Queatro', 'Steeli Shinga', 'Taawul Finti', 'Taawul Kundish', 'Bulketi', 'Alwaax Caadi ah'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: true,
      shapes: ["Kab la'aan", 'Kab', 'Ligaajo'],
      hasLength: true,
      lengths: ['3 mitir', '4 mitir', '5 mitir', '6 mitir'],
    };
  }
  if (/jiingad|roof|sheet|saqaf/.test(name)) {
    return {
      subtypes: ['Jiingad Cad', 'Jiingad Midab (Color)', 'Jiingad Tayl (Tile)', 'Ashaamiito', 'Gutter / Biyo-mareen', 'Roodhi / Ridge Cap'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: true,
      lengths: ['2m (6.5ft)', '2.5m (8ft)', '3m (10ft)', '3.6m (12ft)'],
    };
  }
  if (/\btiir\b|tiir/.test(name)) {
    return {
      subtypes: ['Tiir Qori', 'Tiir Bir ah', 'Tiir Shamiito'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: true,
      shapes: ["Kab la'aan", 'Kab'],
      hasLength: true,
      lengths: ['3 mitir', '3.5 mitir', '4 mitir', '5 mitir'],
    };
  }
  if (/pipe|tuubo/.test(name)) {
    return {
      subtypes: ['PVC Biyo', 'PVC Koronto', 'HDPE', 'PPR'],
      hasCondition: false,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: true,
      lengths: ['1/2 inch', '3/4 inch', '1 inch', '1.5 inch', '2 inch', '3 inch', '4 inch', '6 mitir'],
    };
  }
  if (/metal|bir|musbaar|hardware/.test(name)) {
    return {
      subtypes: ['Bir 6mm', 'Bir 8mm', 'Bir 10mm', 'Bir 12mm', 'Bir 14mm', 'Bir 16mm', 'Musbaar 2 inch', 'Musbaar 3 inch', 'Musbaar 4 inch'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: true,
      lengths: ['6 mitir', '12 mitir'],
    };
  }
  if (/cement|shamiito|shamito|budada/.test(name)) {
    return {
      subtypes: ['Shamiito Cad', 'Shamiito Dambar (Grey)', 'Shamiito Degdeg ah', 'Gypsum / Basto'],
      hasCondition: true,
      conditions: ['Cusub', 'Celis'],
      hasShape: false,
      shapes: [],
      hasLength: false,
      lengths: [],
    };
  }
  if (/paint|rinji|finishing/.test(name)) {
    return {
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
    subtypes: [],
    hasCondition: false,
    conditions: ['Cusub', 'Celis'],
    hasShape: false,
    shapes: ["Kab la'aan", 'Kab'],
    hasLength: false,
    lengths: [],
  };
};

const enrichCategoryRecord = async (record) => {
  const preset = defaultCategoryPreset(record.name);
  const needsSubtypes = !Array.isArray(record.subtypes) || (record.subtypes.length === 0 && preset.subtypes.length > 0);
  const needsConditionFlag = record.hasCondition === undefined || (record.hasCondition === false && preset.hasCondition === true && (!record.subtypes || record.subtypes.length === 0));
  const needsConditions = !Array.isArray(record.conditions) || record.conditions.length === 0;
  const needsShapeFlag = record.hasShape === undefined || (record.hasShape === false && preset.hasShape === true && (!record.subtypes || record.subtypes.length === 0));
  const needsShapes = !Array.isArray(record.shapes) || (record.shapes.length === 0 && preset.shapes.length > 0);
  const needsLengthFlag = record.hasLength === undefined || (record.hasLength === false && preset.hasLength === true && (!record.subtypes || record.subtypes.length === 0));
  const needsLengths = !Array.isArray(record.lengths) || (record.lengths.length === 0 && (preset.lengths || []).length > 0);

  if (needsSubtypes || needsConditionFlag || needsConditions || needsShapeFlag || needsShapes || needsLengthFlag || needsLengths) {
    if (needsSubtypes) record.subtypes = preset.subtypes;
    if (needsConditionFlag) record.hasCondition = preset.hasCondition;
    if (needsConditions) record.conditions = preset.conditions;
    if (needsShapeFlag) record.hasShape = preset.hasShape;
    if (needsShapes) record.shapes = preset.shapes;
    if (needsLengthFlag) record.hasLength = preset.hasLength;
    if (needsLengths) record.lengths = preset.lengths || [];
    await record.save().catch(() => {});
  }
  return record;
};

const ensureCategoryRecords = async (qandal) => {
  let records = await ProductCategory.find({ qandalId: qandal._id }).sort({ name: 1 });
  const legacyCategories = qandal.categories?.length ? qandal.categories : defaultCategories;
  if (!records.length) {
    await ProductCategory.insertMany(
      legacyCategories.map((name) => ({
        qandalId: qandal._id,
        name,
        isActive: true,
        ...defaultCategoryPreset(name),
      })),
      { ordered: false }
    ).catch(() => {});
    records = await ProductCategory.find({ qandalId: qandal._id }).sort({ name: 1 });
  } else {
    const existingNames = new Set(records.map((r) => String(r.name || '').trim().toLowerCase()));
    for (const name of legacyCategories) {
      const clean = String(name || '').trim();
      if (clean && !existingNames.has(clean.toLowerCase())) {
        const created = await ProductCategory.create({
          qandalId: qandal._id,
          name: clean,
          isActive: true,
          ...defaultCategoryPreset(clean),
        }).catch(() => null);
        if (created) records.push(created);
      }
    }
  }
  for (const record of records) {
    await enrichCategoryRecord(record);
  }
  return records;
};

const cleanUnitRows = (rows, kind) => {
  if (!Array.isArray(rows)) return [];

  return rows
    .map((row) => {
      const name = String(row?.name || '').trim();
      if (!name) return null;
      if (kind === 'purchase') {
        return {
          name,
          toStock: row.toStock === '' || row.toStock === undefined ? null : Number(row.toStock),
          costPrice: row.costPrice === '' || row.costPrice === undefined ? 0 : Number(row.costPrice),
        };
      }
      return {
        name,
        fromStock: row.fromStock === '' || row.fromStock === undefined ? null : Number(row.fromStock),
        price: row.price === '' || row.price === undefined ? 0 : Number(row.price),
        minQuantity: row.minQuantity === '' || row.minQuantity === undefined ? null : Number(row.minQuantity),
        step: row.step === '' || row.step === undefined ? null : Number(row.step),
      };
    })
    .filter(Boolean);
};

const flexibleProductFields = (body) => {
  const productKind = ['general', 'timber', 'pipe', 'roofing', 'musbaar', 'shamato', 'meter'].includes(body.productKind)
    ? body.productKind
    : '';
  const detectedKind = productKind || resolveProductKind({
    name: body.name,
    category: body.category,
    variantName: body.variantName,
    materialType: body.materialType,
  });

  const stockUnit = String(body.stockUnit || body.unit || (detectedKind === 'musbaar' || detectedKind === 'shamato' ? 'Kg' : (detectedKind === 'pipe' || detectedKind === 'meter') ? 'Mitir' : 'Xabbo')).trim();
  const purchaseUnits = cleanUnitRows(body.purchaseUnits, 'purchase');
  let saleUnits = cleanUnitRows(body.saleUnits, 'sale');
  const legacySellingPrice = Number(body.sellingPrice) || 0;

  if (saleUnits.length === 0) {
    const isPipeDefault = detectedKind === 'pipe';
    const isMeterDefault = detectedKind === 'meter';
    const minQty = isPipeDefault ? 0.125 : isMeterDefault ? 0.01 : 1;
    const stepQty = isPipeDefault ? 0.125 : isMeterDefault ? 0.01 : 1;
    saleUnits.push({
      name: stockUnit,
      fromStock: 1,
      price: legacySellingPrice,
      minQuantity: minQty,
      step: stepQty,
    });
  }

  // Timber is strictly sold by pieces (no length ledger or offcut tracking).
  // Only pipes support the remaining_ledger and track_remaining policy.
  const isPipe = detectedKind === 'pipe';
  const requestedTracking = ['quantity', 'piece_length', 'remaining_ledger'].includes(body.stockTracking) ? body.stockTracking : '';
  const resolvedStockTracking = isPipe
    ? (requestedTracking || 'remaining_ledger')
    : 'quantity';
  const resolvedOffcutPolicy = isPipe
    ? (['none', 'separate_variant', 'track_remaining'].includes(body.offcutPolicy) ? body.offcutPolicy : 'track_remaining')
    : 'none';

  const behaviorMode = ['bulk_weight', 'piece_whole', 'pipe_cuttable', 'meter_cuttable'].includes(body.behaviorMode)
    ? body.behaviorMode
    : (detectedKind === 'pipe' ? 'pipe_cuttable' : detectedKind === 'meter' ? 'meter_cuttable' : detectedKind === 'musbaar' || detectedKind === 'shamato' ? 'bulk_weight' : 'piece_whole');

  const resolvedPieceLength = isPipe || behaviorMode === 'meter_cuttable'
    ? (Number(body.pieceLength) > 0
      ? Number(body.pieceLength)
      : (Number(body.dimensions?.length) > 0 ? Number(body.dimensions.length) : (behaviorMode === 'meter_cuttable' ? 5.8 : 1)))
    : (body.pieceLength === '' || body.pieceLength === undefined ? null : Number(body.pieceLength));

  return {
    behaviorMode,
    productKind: detectedKind,
    variantName: String(body.variantName || '').trim(),
    condition: String(body.condition || '').trim(),
    shape: String(body.shape || '').trim(),
    materialType: String(body.materialType || '').trim(),
    dimensions: {
      length: body.dimensions?.length === '' || body.dimensions?.length === undefined ? null : Number(body.dimensions.length),
      width: body.dimensions?.width === '' || body.dimensions?.width === undefined ? null : Number(body.dimensions.width),
      thickness: body.dimensions?.thickness === '' || body.dimensions?.thickness === undefined ? null : Number(body.dimensions.thickness),
      diameter: body.dimensions?.diameter === '' || body.dimensions?.diameter === undefined ? null : Number(body.dimensions.diameter),
      weight: body.dimensions?.weight === '' || body.dimensions?.weight === undefined ? null : Number(body.dimensions.weight),
    },
    customAttributes: Array.isArray(body.customAttributes)
      ? body.customAttributes.map((attribute) => ({ key: String(attribute?.key || '').trim(), value: String(attribute?.value || '').trim() })).filter((attribute) => attribute.key && attribute.value)
      : [],
    offcutPolicy: resolvedOffcutPolicy,
    stockTracking: resolvedStockTracking,
    pieceLength: resolvedPieceLength,
    stockUnit,
    purchaseUnits,
    saleUnits,
    sellByAmount: Boolean(body.sellByAmount),
    amountStep: Math.max(0.01, Number(body.amountStep) || 0.25),
  };
};

// @desc    Get all products for current Qandal
// @route   GET /api/products
// @access  Qandal users with inventory module
const getProducts = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { search, category, lowStock, status } = req.query;

    const filter = { qandalId };

    if (search) {
      filter.$or = ['name', 'sku', 'variantName', 'condition', 'shape', 'materialType', 'category']
        .map((field) => ({ [field]: { $regex: search, $options: 'i' } }));
    }

    const categoryAliases = category && category !== 'all' ? resolveCategoryAliases(category) : [];
    if (status && status !== 'all') filter.status = status;

    let products = await Product.find(filter).sort({ name: 1 });

    if (categoryAliases.length > 0) {
      products = products.filter((p) =>
        categoryAliases.includes(String(p.category || '').trim().toLowerCase())
      );
    }

    if (lowStock === 'true') {
      products = products.filter((p) => p.stockQuantity <= p.alertQuantity);
    }

    return res.json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    return res.status(error.statusCode || (error.name === 'ValidationError' ? 400 : 500)).json({ success: false, message: error.message });
  }
};

// @desc    Create new product
// @route   POST /api/products
// @access  Qandal users with inventory permission
const createProduct = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const {
      name,
      category,
      unit,
      costPrice,
      sellingPrice,
      stockQuantity,
      alertQuantity,
      description,
      sku,
      behaviorMode,
      productKind,
      variantName,
      condition,
      shape,
      stockUnit,
      purchaseUnits,
      saleUnits,
      sellByAmount,
      amountStep,
      materialType,
      dimensions,
      customAttributes,
      offcutPolicy,
      stockTracking,
      pieceLength,
      initialPieceLengths,
      status,
    } = req.body;

    const hasLegacySellingPrice = sellingPrice !== undefined && sellingPrice !== '';
    const hasConfiguredSalePrice = Array.isArray(saleUnits) && saleUnits.some((row) => Number(row?.price) >= 0 && row?.price !== '');
    if (!name || (!hasLegacySellingPrice && !hasConfiguredSalePrice)) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan geli magaca alaabta iyo qiimaha iibka.',
      });
    }

    if (sku && await Product.exists({ qandalId, sku: String(sku).trim() })) {
      return res.status(409).json({ success: false, message: `SKU-ga '${sku}' hore ayaa loo isticmaalay.` });
    }

    if (Number(stockQuantity || 0) < 0) {
      return res.status(400).json({ success: false, message: 'Stock-gu kama yaraan karo eber.' });
    }

    const flexibleFields = flexibleProductFields({
      name,
      category,
      behaviorMode,
      productKind,
      variantName,
      condition,
      shape,
      stockUnit,
      unit,
      purchaseUnits,
      saleUnits,
      sellByAmount,
      amountStep,
      sellingPrice,
      materialType,
      dimensions,
      customAttributes,
      offcutPolicy,
      stockTracking,
      pieceLength,
    });

    const explicitPieceLengths = Array.isArray(initialPieceLengths)
      ? normalizePieceLengths({ pieceLengths: initialPieceLengths })
      : [];
    if (Array.isArray(initialPieceLengths) && explicitPieceLengths.length !== initialPieceLengths.length) {
      return res.status(400).json({ success: false, message: 'Dherer kasta oo stock-piece ah waa inuu ka weyn yahay eber.' });
    }
    if (explicitPieceLengths.length > 0 && Math.abs(explicitPieceLengths.reduce((sum, length) => sum + length, 0) - Number(stockQuantity || 0)) > 0.000001) {
      return res.status(400).json({ success: false, message: 'Wadarta dhererka pieces-ka waa inay la mid noqotaa stock quantity-ga.' });
    }
    if (explicitPieceLengths.length > 0 && !(Number(flexibleFields.pieceLength) > 0)) {
      flexibleFields.pieceLength = explicitPieceLengths[0];
    }

    const resolvedSellingPrice = hasLegacySellingPrice
      ? Number(sellingPrice) || 0
      : Number(flexibleFields.saleUnits[0]?.price) || 0;

    const cleanName = name.trim();
    const cleanCategory = category ? category.trim() : 'Guud';
    const norm = (val) => String(val || '').trim().toLowerCase();
    const existingActiveProducts = await Product.find({ qandalId, status: 'active' });
    const duplicateProduct = existingActiveProducts.find((item) => (
      norm(item.name) === norm(cleanName)
      && norm(item.category) === norm(cleanCategory)
      && norm(item.condition) === norm(flexibleFields.condition)
      && norm(item.variantName) === norm(flexibleFields.variantName)
      && norm(item.shape) === norm(flexibleFields.shape)
    ));
    if (duplicateProduct) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        message: `Alaabta '${cleanName}' hore ayaa loogu diiwaangeliyey qaybta '${cleanCategory}'. Haddii aad rabto inaad stock ku darto, isticmaal 'Soo geli'.`,
      });
    }

    const product = new Product({
      qandalId,
      name: cleanName,
      category: cleanCategory,
      unit: unit ? unit.trim() : 'Xabbo',
      costPrice: Number(costPrice) || 0,
      sellingPrice: resolvedSellingPrice,
      stockQuantity: Number(stockQuantity) || 0,
      alertQuantity: alertQuantity !== undefined ? Number(alertQuantity) : 5,
      description: description || '',
      sku: String(sku || '').trim(),
      status: status === 'inactive' ? 'inactive' : 'active',
      ...flexibleFields,
    });

    validateProductConfiguration(product);
    await product.save();

    // Auto-sync category and subtypes so any newly used category or nuuc is permanently saved
    if (cleanCategory) {
      try {
        const catRecord = await ProductCategory.findOne({ qandalId, name: cleanCategory });
        if (catRecord) {
          let updated = false;
          if (flexibleFields.materialType) {
            const cleanSub = String(flexibleFields.materialType).trim();
            if (cleanSub && Array.isArray(catRecord.subtypes) && !catRecord.subtypes.some((s) => s.toLowerCase() === cleanSub.toLowerCase())) {
              catRecord.subtypes.push(cleanSub);
              updated = true;
            }
          }
          if (!catRecord.isActive) {
            catRecord.isActive = true;
            updated = true;
          }
          if (updated) await catRecord.save().catch(() => {});
        } else {
          const preset = defaultCategoryPreset(cleanCategory);
          const initialSubtypes = sanitizeStringList([
            ...(preset.subtypes || []),
            ...(flexibleFields.materialType ? [flexibleFields.materialType] : []),
          ]);
          await ProductCategory.create({
            qandalId,
            name: cleanCategory,
            isActive: true,
            subtypes: initialSubtypes,
            hasCondition: preset.hasCondition,
            conditions: preset.conditions,
            hasShape: preset.hasShape,
            shapes: preset.shapes,
            hasLength: preset.hasLength,
            lengths: preset.lengths || [],
          }).catch(() => {});
        }
      } catch (catErr) {
        // non-blocking
      }
    }

    if (isPieceTracked(product)) {
      await receiveStockPieces({
        product,
        qandalId,
        pieceLengths: explicitPieceLengths,
        pieceLength: product.pieceLength || product.dimensions?.length,
        totalLength: explicitPieceLengths.length > 0 ? undefined : product.stockQuantity,
        createdBy: req.user._id,
      });
    }

    if (Number(product.stockQuantity) > 0) {
      await StockRestockLog.create({
        qandalId,
        productId: product._id,
        productName: product.name,
        category: product.category || 'Guud',
        type: 'initial',
        receivedQuantity: Number(product.stockQuantity),
        purchaseUnit: product.stockUnit || product.unit || 'Xabbo',
        quantityAdded: Number(product.stockQuantity),
        stockUnit: product.stockUnit || product.unit || 'Xabbo',
        unitCost: Number(product.costPrice) || 0,
        totalCost: Math.round(((Number(product.stockQuantity) * (Number(product.costPrice) || 0)) + Number.EPSILON) * 100) / 100,
        previousStock: 0,
        newStock: Number(product.stockQuantity),
        note: 'Diiwaangelinta hore ee alaabta',
        createdBy: req.user?._id || null,
        createdByName: req.user?.fullName || req.user?.username || '',
      }).catch(() => {});
    }

    return res.status(201).json({
      success: true,
      message: `Alaabta '${product.name}' si guul leh ayaa loo diiwaangeliyey.`,
      data: product,
    });
  } catch (error) {
    return res.status(error.statusCode || (error.name === 'ValidationError' ? 400 : 500)).json({ success: false, message: error.message });
  }
};

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Qandal users
const updateProduct = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const product = await Product.findOne({ _id: req.params.id, qandalId });

    if (!product) {
      return res.status(404).json({ success: false, message: 'Alaabtan lama helin.' });
    }

    const {
      name,
      category,
      unit,
      costPrice,
      sellingPrice,
      stockQuantity,
      alertQuantity,
      description,
      sku,
      behaviorMode,
      productKind,
      variantName,
      condition,
      shape,
      stockUnit,
      purchaseUnits,
      saleUnits,
      sellByAmount,
      amountStep,
      materialType,
      dimensions,
      customAttributes,
      offcutPolicy,
      stockTracking,
      pieceLength,
      initialPieceLengths,
      status,
    } = req.body;

    const explicitPieceLengths = Array.isArray(initialPieceLengths)
      ? normalizePieceLengths({ pieceLengths: initialPieceLengths })
      : [];
    if (Array.isArray(initialPieceLengths) && explicitPieceLengths.some((length) => !Number.isFinite(length) || length <= 0)) {
      return res.status(400).json({ success: false, message: 'Dherer kasta oo stock-piece ah waa inuu ka weyn yahay eber.' });
    }

    if (name) product.name = name.trim();
    if (category) product.category = category.trim();
    if (unit) product.unit = unit.trim();
    if (costPrice !== undefined) product.costPrice = Number(costPrice);
    if (sellingPrice !== undefined) product.sellingPrice = Number(sellingPrice);
    if (stockQuantity !== undefined) product.stockQuantity = Number(stockQuantity);
    if (alertQuantity !== undefined) product.alertQuantity = Number(alertQuantity);
    if (description !== undefined) product.description = description.trim();
    if (sku !== undefined) {
      const normalizedSku = String(sku || '').trim();
      if (normalizedSku && await Product.exists({ qandalId, sku: normalizedSku, _id: { $ne: product._id } })) {
        return res.status(409).json({ success: false, message: `SKU-ga '${normalizedSku}' hore ayaa loo isticmaalay.` });
      }
      product.sku = normalizedSku;
    }
    if (status !== undefined) product.status = status === 'inactive' ? 'inactive' : 'active';
    if (stockQuantity !== undefined && Number(stockQuantity) < 0) {
      return res.status(400).json({ success: false, message: 'Stock-gu kama yaraan karo eber.' });
    }

    const flexibleFields = flexibleProductFields({
      name: name !== undefined ? name : product.name,
      category: category !== undefined ? category : product.category,
      behaviorMode: behaviorMode !== undefined ? behaviorMode : product.behaviorMode,
      productKind: productKind !== undefined ? productKind : product.productKind,
      variantName: variantName !== undefined ? variantName : product.variantName,
      condition: condition !== undefined ? condition : product.condition,
      shape: shape !== undefined ? shape : product.shape,
      materialType: materialType !== undefined ? materialType : product.materialType,
      dimensions: dimensions !== undefined ? dimensions : product.dimensions,
      customAttributes: customAttributes !== undefined ? customAttributes : product.customAttributes,
      offcutPolicy: offcutPolicy !== undefined ? offcutPolicy : product.offcutPolicy,
      stockTracking: stockTracking !== undefined ? stockTracking : product.stockTracking,
      pieceLength: pieceLength !== undefined ? pieceLength : product.pieceLength,
      stockUnit: stockUnit !== undefined ? stockUnit : product.stockUnit || product.unit,
      unit: unit !== undefined ? unit : product.unit,
      purchaseUnits: purchaseUnits !== undefined ? purchaseUnits : product.purchaseUnits,
      saleUnits: saleUnits !== undefined ? saleUnits : product.saleUnits,
      sellByAmount: sellByAmount !== undefined ? sellByAmount : product.sellByAmount,
      amountStep: amountStep !== undefined ? amountStep : product.amountStep,
      sellingPrice: sellingPrice !== undefined ? sellingPrice : product.sellingPrice,
    });
    if (explicitPieceLengths.length > 0 && !(Number(flexibleFields.pieceLength) > 0)) {
      flexibleFields.pieceLength = explicitPieceLengths[0];
    }
    Object.assign(product, flexibleFields);

    validateProductConfiguration(product);

    await product.save();
    if (isPieceTracked(product)) {
      await syncProductStockPieces({
        product,
        qandalId,
        pieceLengths: explicitPieceLengths,
        createdBy: req.user._id,
      });
    }

    return res.json({
      success: true,
      message: 'Alaabta si guul leh ayaa loo cusboonaysiiyey.',
      data: product,
    });
  } catch (error) {
    return res.status(error.statusCode || (error.name === 'ValidationError' ? 400 : 500)).json({ success: false, message: error.message });
  }
};

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Qandal users
const deleteProduct = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    // Products can be referenced by historical sales. Deactivate instead of
    // physically deleting the record so stock history and invoices remain valid.
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, qandalId },
      { $set: { status: 'inactive' } },
      { new: true }
    );

    if (!product) {
      return res.status(404).json({ success: false, message: 'Alaabtan lama helin.' });
    }

    return res.json({
      success: true,
      message: `Alaabta '${product.name}' waa la xidhay (inactive); xogtii hore waa la ilaaliyey.`,
    });
  } catch (error) {
    return res.status(error.statusCode || (error.name === 'ValidationError' ? 400 : 500)).json({ success: false, message: error.message });
  }
};

// @desc    Adjust stock quantity
// @route   POST /api/products/:id/adjust-stock
// @access  Qandal users
const adjustStock = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { quantityChange, receivedQuantity, purchaseUnit } = req.body; // positive (added) or negative (subtracted)
    const product = await Product.findOne({ _id: req.params.id, qandalId });
    if (!product) {
      return res.status(404).json({ success: false, message: 'Alaabtan lama helin.' });
    }

    let stockDelta = quantityChange;
    let selectedPurchaseUnit = null;
    const previousStock = product.stockQuantity;
    if (receivedQuantity !== undefined) {
      const received = Number(receivedQuantity);
      if (!Number.isFinite(received) || received <= 0) {
        return res.status(400).json({ success: false, message: 'Fadlan geli tirada soo-gelaysa.' });
      }
      selectedPurchaseUnit = Array.isArray(product.purchaseUnits)
        ? product.purchaseUnits.find((unit) => unit.name.toLowerCase() === String(purchaseUnit || '').trim().toLowerCase())
        : null;
      if (purchaseUnit && !selectedPurchaseUnit) {
        return res.status(400).json({ success: false, message: `Purchase unit-ka '${purchaseUnit}' lama helin.` });
      }
      stockDelta = received * (Number(selectedPurchaseUnit?.toStock) || 1);
    }

    if (stockDelta === undefined || isNaN(stockDelta)) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan geli tirada la kordhinayo ama la dhimayo.',
      });
    }

    if (Number(stockDelta) < 0 && isPieceTracked(product)) {
      const consumed = await consumeProductStock({
        product,
        qandalId,
        quantity: Math.abs(Number(stockDelta)),
        movementType: 'cut',
        referenceType: 'adjustment',
        pieceId: req.body.pieceId || null,
        createdBy: req.user._id,
      });
      return res.json({
        success: true,
        message: 'Tirada stock-ga si guul leh ayaa loo beddelay.',
        data: consumed.product,
        movements: consumed.movements,
      });
    }

    const nextStock = Number(product.stockQuantity) + Number(stockDelta);
    if (nextStock < -0.000001) {
      return res.status(400).json({ success: false, message: 'Stock-ga kama yaraan karo eber.' });
    }
    product.stockQuantity = Math.max(0, nextStock);

    if (receivedQuantity !== undefined && selectedPurchaseUnit?.costPrice > 0 && product.stockQuantity > 0) {
      const incomingCost = Number(receivedQuantity) * Number(selectedPurchaseUnit.costPrice);
      product.costPrice = ((previousStock * Number(product.costPrice || 0)) + incomingCost) / product.stockQuantity;
    }

    const addedQty = Number(stockDelta);
    if (addedQty > 0) {
      const explicitTotalCost = Number(req.body.totalCost);
      const explicitUnitCost = Number(req.body.unitCost);
      const resolvedUnitCost = Number.isFinite(explicitUnitCost) && explicitUnitCost >= 0
        ? explicitUnitCost
        : (Number.isFinite(explicitTotalCost) && explicitTotalCost >= 0
          ? explicitTotalCost / addedQty
          : (Number(selectedPurchaseUnit?.costPrice) > 0
            ? (Number(selectedPurchaseUnit.costPrice) / (Number(selectedPurchaseUnit.toStock) || 1))
            : (Number(product.costPrice) || 0)));
      const resolvedTotalCost = Number.isFinite(explicitTotalCost) && explicitTotalCost >= 0
        ? Math.round((explicitTotalCost + Number.EPSILON) * 100) / 100
        : Math.round(((addedQty * resolvedUnitCost) + Number.EPSILON) * 100) / 100;

      if ((Number.isFinite(explicitUnitCost) && explicitUnitCost >= 0) || (Number.isFinite(explicitTotalCost) && explicitTotalCost >= 0)) {
        if (product.stockQuantity > 0) {
          product.costPrice = Math.round((((previousStock * Number(product.costPrice || 0)) + resolvedTotalCost) / product.stockQuantity + Number.EPSILON) * 10000) / 10000;
        }
      }

      await StockRestockLog.create({
        qandalId,
        productId: product._id,
        productName: product.name,
        category: product.category || 'Guud',
        type: 'restock',
        receivedQuantity: receivedQuantity !== undefined ? Number(receivedQuantity) : addedQty,
        purchaseUnit: selectedPurchaseUnit?.name || product.stockUnit || product.unit || 'Xabbo',
        quantityAdded: addedQty,
        stockUnit: product.stockUnit || product.unit || 'Xabbo',
        unitCost: Math.round((resolvedUnitCost + Number.EPSILON) * 10000) / 10000,
        totalCost: resolvedTotalCost,
        previousStock,
        newStock: product.stockQuantity,
        note: String(req.body.note || '').trim(),
        createdBy: req.user?._id || null,
        createdByName: req.user?.fullName || req.user?.username || '',
      }).catch(() => {});
    }

    if (Number(stockDelta) > 0 && isPieceTracked(product)) {
      const pieceLengths = normalizePieceLengths({
        pieceLengths: req.body.pieceLengths,
        pieceLength: req.body.pieceLength || product.pieceLength || product.dimensions?.length,
        pieceCount: req.body.pieceCount,
        totalLength: stockDelta,
      });
      if (pieceLengths.length === 0 || pieceLengths.some((length) => !Number.isFinite(length) || length <= 0) || Math.abs(pieceLengths.reduce((sum, length) => sum + length, 0) - Number(stockDelta)) > 0.000001) {
        return res.status(400).json({ success: false, message: 'Soo-gelinta tracked stock-ga waxay u baahan tahay dherer pieces sax ah.' });
      }
      await product.save();
      try {
        await receiveStockPieces({ product, qandalId, pieceLengths, createdBy: req.user._id });
      } catch (error) {
        await Product.updateOne({ _id: product._id, qandalId }, { $inc: { stockQuantity: -Number(stockDelta) } });
        throw error;
      }
      return res.json({ success: true, message: 'Stock-ga iyo pieces-ka si guul leh ayaa loo kordhiyey.', data: product });
    }

    await product.save();

    return res.json({
      success: true,
      message: 'Tirada stock-ga si guul leh ayaa loo beddelay.',
      data: product,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getStockPieces = async (req, res) => {
  try {
    const product = await Product.findOne({ _id: req.params.id, qandalId: req.user.qandalId });
    if (!product) return res.status(404).json({ success: false, message: 'Alaabtan lama helin.' });
    const pieces = await getProductStockPieces({ productId: product._id, qandalId: req.user.qandalId });
    return res.json({ success: true, data: pieces });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get restock history (batches) for a product
// @route   GET /api/products/:id/restock-history
// @access  Qandal users
const getProductRestockHistory = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const product = await Product.findOne({ _id: req.params.id, qandalId }).lean();
    if (!product) return res.status(404).json({ success: false, message: 'Alaabtan lama helin.' });

    const logs = await StockRestockLog.find({ qandalId, productId: product._id })
      .sort({ createdAt: -1 })
      .lean();

    const totalQuantityBrought = logs.reduce((sum, l) => sum + (Number(l.quantityAdded) || 0), 0);
    const totalCostSpent = Math.round((logs.reduce((sum, l) => sum + (Number(l.totalCost) || 0), 0) + Number.EPSILON) * 100) / 100;

    return res.json({
      success: true,
      data: {
        product: {
          _id: product._id,
          name: product.name,
          stockUnit: product.stockUnit || product.unit || 'Xabbo',
          currentStock: product.stockQuantity || 0,
        },
        summary: {
          restockCount: logs.length,
          totalQuantityBrought,
          totalCostSpent,
        },
        logs,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get categories and units for current Qandal
// @route   GET /api/products/meta/categories-and-units
// @access  Qandal users with inventory module
const getCategoriesAndUnits = async (req, res) => {
  try {
    const qandal = await Qandal.findById(req.user.qandalId);
    if (!qandal) {
      return res.status(404).json({ success: false, message: 'Qandalka lama helin.' });
    }

    const defaultUnits = ['Kiish', 'Xabbo', 'Baaldi', 'Mitir', 'Kartoon', 'Kg', 'Litar'];

    const categoryRecords = await ensureCategoryRecords(qandal);
    const activeRecords = categoryRecords.filter((category) => category.isActive);
    const categories = activeRecords.map((category) => category.name);
    const units =
      qandal.units && qandal.units.length > 0 ? qandal.units : defaultUnits;

    if (!units.includes('Kg')) units.push('Kg');
    if (!units.includes('Litar')) units.push('Litar');

    return res.json({
      success: true,
      categories,
      categoryConfigs: activeRecords,
      units,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getProductCategories = async (req, res) => {
  try {
    const qandal = await Qandal.findById(req.user.qandalId);
    if (!qandal) return res.status(404).json({ success: false, message: 'Qandalka lama helin.' });
    const categories = await ensureCategoryRecords(qandal);
    return res.json({ success: true, data: categories });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const createProductCategory = async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ success: false, message: 'Magaca category-ga waa waajib.' });
    const preset = defaultCategoryPreset(name);
    const subtypes = req.body?.subtypes !== undefined ? sanitizeStringList(req.body.subtypes) : preset.subtypes;
    const hasCondition = req.body?.hasCondition !== undefined ? Boolean(req.body.hasCondition) : preset.hasCondition;
    const conditions = req.body?.conditions !== undefined ? sanitizeStringList(req.body.conditions) : preset.conditions;
    const hasShape = req.body?.hasShape !== undefined ? Boolean(req.body.hasShape) : preset.hasShape;
    const shapes = req.body?.shapes !== undefined ? sanitizeStringList(req.body.shapes) : preset.shapes;
    const hasLength = req.body?.hasLength !== undefined ? Boolean(req.body.hasLength) : preset.hasLength;
    const lengths = req.body?.lengths !== undefined ? sanitizeStringList(req.body.lengths) : (preset.lengths || []);

    const qandal = await Qandal.findById(req.user.qandalId);
    if (qandal) {
      const currentCats = Array.isArray(qandal.categories) ? qandal.categories : [...defaultCategories];
      if (!currentCats.some((c) => c.toLowerCase() === name.toLowerCase())) {
        qandal.categories = [...currentCats, name];
        await qandal.save();
      }
    }

    const existing = await ProductCategory.findOne({ qandalId: req.user.qandalId, name });
    if (existing) {
      existing.isActive = true;
      if (req.body?.subtypes !== undefined) existing.subtypes = subtypes;
      if (req.body?.hasCondition !== undefined) existing.hasCondition = hasCondition;
      if (req.body?.conditions !== undefined) existing.conditions = conditions;
      if (req.body?.hasShape !== undefined) existing.hasShape = hasShape;
      if (req.body?.shapes !== undefined) existing.shapes = shapes;
      if (req.body?.hasLength !== undefined) existing.hasLength = hasLength;
      if (req.body?.lengths !== undefined) existing.lengths = lengths;
      await existing.save();
      return res.json({ success: true, data: existing, reactivated: true });
    }
    const category = await ProductCategory.create({
      qandalId: req.user.qandalId,
      name,
      isActive: true,
      subtypes,
      hasCondition,
      conditions,
      hasShape,
      shapes,
      hasLength,
      lengths,
    });
    if (Number(product.stockQuantity) > 0) {
      await StockRestockLog.create({
        qandalId,
        productId: product._id,
        productName: product.name,
        category: product.category || 'Guud',
        type: 'initial',
        receivedQuantity: Number(product.stockQuantity),
        purchaseUnit: product.stockUnit || product.unit || 'Xabbo',
        quantityAdded: Number(product.stockQuantity),
        stockUnit: product.stockUnit || product.unit || 'Xabbo',
        unitCost: Number(product.costPrice) || 0,
        totalCost: Math.round(((Number(product.stockQuantity) * (Number(product.costPrice) || 0)) + Number.EPSILON) * 100) / 100,
        previousStock: 0,
        newStock: Number(product.stockQuantity),
        note: 'Diiwaangelinta hore ee alaabta',
        createdBy: req.user?._id || null,
        createdByName: req.user?.fullName || req.user?.username || '',
      }).catch(() => {});
    }

    return res.status(201).json({ success: true, data: category });
  } catch (error) {
    return res.status(error.code === 11000 ? 409 : 500).json({ success: false, message: error.code === 11000 ? 'Category-kan hore ayuu u jiray.' : error.message });
  }
};

const updateProductCategory = async (req, res) => {
  try {
    const category = await ProductCategory.findOne({ _id: req.params.id, qandalId: req.user.qandalId });
    if (!category) return res.status(404).json({ success: false, message: 'Category-ga lama helin.' });
    const previousName = category.name;
    const nextName = req.body?.name !== undefined ? String(req.body.name || '').trim() : category.name;
    if (!nextName) return res.status(400).json({ success: false, message: 'Magaca category-ga waa waajib.' });

    category.name = nextName;
    if (req.body?.subtypes !== undefined) category.subtypes = sanitizeStringList(req.body.subtypes);
    if (req.body?.hasCondition !== undefined) category.hasCondition = Boolean(req.body.hasCondition);
    if (req.body?.conditions !== undefined) category.conditions = sanitizeStringList(req.body.conditions);
    if (req.body?.hasShape !== undefined) category.hasShape = Boolean(req.body.hasShape);
    if (req.body?.shapes !== undefined) category.shapes = sanitizeStringList(req.body.shapes);
    if (req.body?.hasLength !== undefined) category.hasLength = Boolean(req.body.hasLength);
    if (req.body?.lengths !== undefined) category.lengths = sanitizeStringList(req.body.lengths);
    await category.save();

    if (previousName !== nextName) {
      await Product.updateMany(
        { qandalId: req.user.qandalId, category: previousName },
        { $set: { category: nextName } }
      );
      const qandal = await Qandal.findById(req.user.qandalId);
      if (qandal && Array.isArray(qandal.categories)) {
        qandal.categories = qandal.categories.map((c) => (c === previousName ? nextName : c));
        await qandal.save();
      }
    }

    return res.json({ success: true, data: category, message: `Noocyada qaybta '${category.name}' waa la kaydiyey.` });
  } catch (error) {
    return res.status(error.code === 11000 ? 409 : 500).json({ success: false, message: error.code === 11000 ? 'Category-kan hore ayuu u jiray.' : error.message });
  }
};

const toggleProductCategory = async (req, res) => {
  try {
    const category = await ProductCategory.findOne({ _id: req.params.id, qandalId: req.user.qandalId });
    if (!category) return res.status(404).json({ success: false, message: 'Category-ga lama helin.' });
    category.isActive = req.body?.isActive !== false;
    await category.save();
    return res.json({ success: true, data: category });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update categories and units for current Qandal
// @route   PUT /api/products/meta/categories-and-units
// @access  Qandal users with inventory permission
const updateCategoriesAndUnits = async (req, res) => {
  try {
    const { categories, units } = req.body;
    const qandal = await Qandal.findById(req.user.qandalId);
    if (!qandal) {
      return res.status(404).json({ success: false, message: 'Qandalka lama helin.' });
    }

    if (Array.isArray(categories)) {
      const previousCategories = [...(qandal.categories || [])];
      qandal.categories = categories.map((c) => String(c).trim()).filter(Boolean);
      const removedCategories = previousCategories.filter((name) => !qandal.categories.includes(name));
      const addedCategories = qandal.categories.filter((name) => !previousCategories.includes(name));
      if (removedCategories.length === 1 && addedCategories.length === 1) {
        await Product.updateMany(
          { qandalId: qandal._id, category: removedCategories[0] },
          { $set: { category: addedCategories[0] } }
        );
      }
      const normalizedCategories = qandal.categories.map((name) => name.toLowerCase());
      const existingCategories = await ProductCategory.find({ qandalId: qandal._id });
      for (const name of qandal.categories) {
        await ProductCategory.findOneAndUpdate(
          { qandalId: qandal._id, name },
          { $set: { isActive: true } },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      }
      await Promise.all(existingCategories
        .filter((category) => !normalizedCategories.includes(category.name.toLowerCase()))
        .map((category) => ProductCategory.updateOne({ _id: category._id }, { $set: { isActive: false } })));
    }

    if (Array.isArray(units)) {
      qandal.units = units.map((u) => String(u).trim()).filter(Boolean);
    }

    await qandal.save();
    const categoryRecords = await ensureCategoryRecords(qandal);
    const activeRecords = categoryRecords.filter((category) => category.isActive);

    return res.json({
      success: true,
      message: 'Qaybaha iyo Qiyaasaha alaabta si guul leh ayaa loo cusbooneysiiyey.',
      categories: qandal.categories,
      categoryConfigs: activeRecords,
      units: qandal.units,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const bulkImportProducts = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    if (req.user.role !== 'admin' && req.user.role !== 'qandal_admin' && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Kaliya Maamulaha (Admin) ayaa loo oggol yahay inuu soo geliyo alaabta Excel.' });
    }
    const { products: rawProducts } = req.body;
    if (!Array.isArray(rawProducts) || rawProducts.length === 0) {
      return res.status(400).json({ success: false, message: 'Fadlan dooro ama soo geli fayl Excel oo sax ah oo ay ku jiraan alaabo.' });
    }

    let importedCount = 0;
    let updatedCount = 0;

    for (const row of rawProducts) {
      const name = String(row.name || row['Magaca Alaabta'] || row['Magaca'] || row.title || '').trim();
      if (!name) continue;

      const category = String(row.category || row['Qaybta'] || row['Category'] || 'Guud').trim();
      const costPrice = Number(row.costPrice ?? row['Qiimaha Soo-iibka'] ?? row['Cost Price'] ?? 0) || 0;
      const sellingPrice = Number(row.sellingPrice ?? row['Qiimaha Iibka'] ?? row['Selling Price'] ?? 0) || 0;
      const stockQuantity = Number(row.stockQuantity ?? row['Tirada Stock-ga'] ?? row['Stock'] ?? row['Quantity'] ?? 0) || 0;
      const alertQuantity = Number(row.alertQuantity ?? row['Stock Alert'] ?? row['Digniin'] ?? 5) || 5;
      const unit = String(row.unit || row['Halbeegga'] || row['Unit'] || 'Xabbo').trim() || 'Xabbo';
      const condition = String(row.condition || row['Xaaladda'] || row['Condition'] || '').trim();
      const shape = String(row.shape || row['Qaabka'] || row['Shape'] || '').trim();
      const variantName = String(row.variantName || row['Variant'] || row['Cabbir'] || '').trim();
      const materialType = String(row.materialType || row['Nooca'] || row['Subtype'] || '').trim();
      const sku = String(row.sku || row['SKU'] || row['Koodhka'] || '').trim();

      const flexible = flexibleProductFields({
        name,
        category,
        unit,
        stockUnit: unit,
        sellingPrice,
        condition,
        shape,
        variantName,
        materialType,
      });

      let product = await Product.findOne({
        qandalId,
        name,
        category,
      });

      if (product) {
        product.costPrice = costPrice;
        product.sellingPrice = sellingPrice;
        product.stockQuantity = stockQuantity;
        product.alertQuantity = alertQuantity;
        if (unit) product.unit = unit;
        if (condition) product.condition = condition;
        if (shape) product.shape = shape;
        if (variantName) product.variantName = variantName;
        if (materialType) product.materialType = materialType;
        if (sku) product.sku = sku;
        await product.save();
        updatedCount++;
      } else {
        product = new Product({
          qandalId,
          name,
          category,
          unit,
          costPrice,
          sellingPrice,
          stockQuantity,
          alertQuantity,
          sku,
          status: 'active',
          ...flexible,
        });
        await product.save();
        importedCount++;
      }

      // Auto-register category & subtypes
      if (category) {
        try {
          const catRecord = await ProductCategory.findOne({ qandalId, name: category });
          if (catRecord) {
            if (materialType && !catRecord.subtypes.some((s) => s.toLowerCase() === materialType.toLowerCase())) {
              catRecord.subtypes.push(materialType);
              await catRecord.save().catch(() => {});
            }
          } else {
            const preset = defaultCategoryPreset(category);
            await ProductCategory.create({
              qandalId,
              name: category,
              isActive: true,
              subtypes: sanitizeStringList([...(preset.subtypes || []), ...(materialType ? [materialType] : [])]),
              hasCondition: preset.hasCondition,
              conditions: preset.conditions,
              hasShape: preset.hasShape,
              shapes: preset.shapes,
              hasLength: preset.hasLength,
              lengths: preset.lengths || [],
            }).catch(() => {});
          }
        } catch (_) {}
      }
    }

    return res.json({
      success: true,
      importedCount,
      updatedCount,
      totalProcessed: importedCount + updatedCount,
      message: `${importedCount} alaabood oo cusub ayaa la soo galiyey, ${updatedCount} alaabna waa la cusboonaysiiyey.`,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  getStockPieces,
  getProductRestockHistory,
  getCategoriesAndUnits,
  updateCategoriesAndUnits,
  getProductCategories,
  createProductCategory,
  updateProductCategory,
  toggleProductCategory,
  bulkImportProducts,
};
