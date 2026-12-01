const { newId, isValidObjectId } = require('../config/mysqlEngine');
const Qandal = require('../models/Qandal');
const Product = require('../models/Product');
const WebsiteOrder = require('../models/WebsiteOrder');
const Sale = require('../models/Sale');
const Customer = require('../models/Customer');
const Debt = require('../models/Debt');
const {
  roundMoney,
  calculateWebsiteLine,
  paymentStatusFor,
} = require('../utils/websiteOrderRules');
const { isRoofingProduct, isNewCondition, isHalfUnit } = require('../utils/inventoryRules');
const { consumeProductStock, restoreProductStock } = require('../utils/stockPieceLedger');
const { saleLineCosting } = require('../utils/profitReport');

const publicSaleRule = (product) => {
  const units = Array.isArray(product.saleUnits) && product.saleUnits.length > 0
    ? product.saleUnits
    : [{ name: product.unit || 'Xabbo', fromStock: 1, price: product.sellingPrice, minQuantity: 1, step: 1 }];
  return units.filter((unit) => !(isRoofingProduct(product) && isNewCondition(product) && isHalfUnit(unit))).map((unit) => ({
    name: unit.name,
    fromStock: unit.fromStock,
    price: unit.price,
    minQuantity: unit.minQuantity,
    step: unit.step,
  }));
};

const safeProduct = (product) => ({
  id: String(product._id),
  qandalId: String(product.qandalId),
  name: product.name,
  sku: product.sku || '',
  category: product.category,
  unit: product.unit,
  variantName: product.variantName || '',
  condition: product.condition || '',
  shape: product.shape || '',
  materialType: product.materialType || '',
  dimensions: product.dimensions || {},
  customAttributes: product.customAttributes || [],
  stockUnit: product.stockUnit || product.unit,
  stockQuantity: product.stockQuantity,
  saleUnits: publicSaleRule(product),
  sellByAmount: Boolean(product.sellByAmount),
  amountStep: product.amountStep,
  description: product.description || '',
});

const publicQandal = (qandal) => ({
  id: String(qandal._id),
  code: qandal.code,
  name: qandal.name,
  ownerName: qandal.ownerName || '',
  phone: qandal.phone || '',
  address: qandal.address || '',
});

const findActiveQandal = async ({ qandalId, qandalCode }) => {
  const filter = { status: 'active' };
  const idCandidate = qandalId !== undefined && qandalId !== null ? String(qandalId).trim() : '';
  const codeCandidate = qandalCode !== undefined && qandalCode !== null ? String(qandalCode).trim() : '';
  if (idCandidate && isValidObjectId(idCandidate)) {
    filter._id = idCandidate;
  } else if (codeCandidate || idCandidate) {
    filter.code = (codeCandidate || idCandidate).toLowerCase();
  } else {
    return null;
  }
  return Qandal.findOne(filter);
};

const orderItemsForSale = (lines) => lines.map((line) => ({
  productId: line.productId,
  productName: line.productName,
  unit: line.unit,
  saleUnit: line.saleUnit,
  quantity: line.quantity,
  amount: line.amount,
  unitPrice: line.unitPrice,
  subtotal: line.subtotal,
  stockQuantity: line.stockQuantity,
  stockPieceMovements: line.stockPieceMovements || [],
  productCategory: line.productCategory || '',
  productDetails: line.productDetails || '',
  stockUnitCost: line.stockUnitCost ?? null,
  costTotal: line.costTotal ?? null,
  grossProfit: line.grossProfit ?? null,
  isAmountSale: line.isAmountSale,
}));

const nextInvoiceNumber = async (qandalId) => {
  let number = 1000 + (await Sale.countDocuments({ qandalId })) + 1;
  while (await Sale.exists({ qandalId, invoiceNumber: `INV-${number}` })) number += 1;
  return `INV-${number}`;
};

// GET /api/website/catalog
// Public, read-only catalog. It never returns cost price, alert quantity, debts, or internal users.
exports.getPublicCatalog = async (req, res) => {
  try {
    const selector = String(req.query.qandal || req.query.qandalId || '').trim();
    const qandal = selector
      ? await findActiveQandal({ qandalId: selector, qandalCode: selector })
      : null;
    if (selector && !qandal) {
      return res.status(404).json({ success: false, message: 'Qandalka lama helin ama ma shaqaynayo.' });
    }

    const qandalFilter = qandal ? { _id: qandal._id } : { status: 'active' };
    const qandals = qandal
      ? [qandal]
      : await Qandal.find(qandalFilter).select('name code ownerName phone address').lean();
    const qandalIds = qandals.map((item) => item._id);
    const products = await Product.find({ qandalId: { $in: qandalIds }, stockQuantity: { $gt: 0 }, status: { $ne: 'inactive' } })
      .select('_id qandalId name sku category unit variantName condition shape materialType dimensions customAttributes stockUnit stockQuantity saleUnits sellingPrice sellByAmount amountStep description status')
      .sort({ name: 1 })
      .lean();

    return res.json({ success: true, qandals: qandals.map(publicQandal), products: products.map(safeProduct) });
  } catch (error) {
    console.error('[public catalog]', error);
    return res.status(500).json({ success: false, message: 'Catalog lama soo qaadi karin.' });
  }
};

// POST /api/website/orders
// Public website submits product IDs and quantities; the server resolves prices and tenant ownership.
exports.createWebsiteOrder = async (req, res) => {
  try {
    const {
      qandalId, qandalCode, customerName, customerPhone, deliveryMethod,
      deliveryAddress, customerNote, items,
    } = req.body || {};

    if (!customerName?.trim() || !customerPhone?.trim()) {
      return res.status(400).json({ success: false, message: 'Magaca iyo telefoonka macmiilka waa waajib.' });
    }
    if (!['delivery', 'pickup'].includes(deliveryMethod)) {
      return res.status(400).json({ success: false, message: 'Dooro delivery ama pickup.' });
    }
    if (deliveryMethod === 'delivery' && !deliveryAddress?.trim()) {
      return res.status(400).json({ success: false, message: 'Cinwaanka delivery-ga waa waajib.' });
    }
    if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
      return res.status(400).json({ success: false, message: 'Dalabku waa inuu leeyahay 1 ilaa 50 alaab.' });
    }

    const qandal = await findActiveQandal({ qandalId, qandalCode });
    if (!qandal) return res.status(404).json({ success: false, message: 'Qandalka lama helin ama ma shaqaynayo.' });

    const normalized = [];
    const requestedStockByProduct = new Map();
    let total = 0;
    for (const line of items) {
      if (!isValidObjectId(line?.productId)) {
        return res.status(400).json({ success: false, message: 'Product ID sax ma aha.' });
      }
      const product = await Product.findOne({ _id: line.productId, qandalId: qandal._id });
      if (!product) {
        return res.status(400).json({ success: false, message: 'Alaab ayaa aan ka tirsanayn qandalka la doortay.' });
      }
      const calculated = calculateWebsiteLine(product, line);
      const key = String(product._id);
      const cumulativeRequested = (requestedStockByProduct.get(key) || 0) + Number(calculated.stockQuantity || 0);
      requestedStockByProduct.set(key, cumulativeRequested);
      if (Number(product.stockQuantity) < cumulativeRequested - 0.000001) {
        return res.status(400).json({
          success: false,
          message: `Stock-ga alaabta '${product.name}' kuma filna.`,
        });
      }
      total += calculated.subtotal;
      normalized.push(calculated);
    }

    const order = await WebsiteOrder.create({
      qandalId: qandal._id,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      deliveryMethod,
      deliveryAddress: deliveryMethod === 'delivery' ? String(deliveryAddress || '').trim() : '',
      customerNote: String(customerNote || '').trim(),
      items: normalized,
      totalAmount: roundMoney(total),
    });
    order.orderNumber = `WEB-${order.createdAt.getTime().toString().slice(-8)}-${String(order._id).slice(-4).toUpperCase()}`;
    await order.save();

    return res.status(201).json({
      success: true,
      message: 'Dalabka waa la gudbiyey; wuxuu sugayaa ansixinta qandalka.',
      data: { orderId: order._id, orderNumber: order.orderNumber, status: order.status, totalAmount: order.totalAmount },
    });
  } catch (error) {
    console.error('[create website order]', error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : 'Dalabka lama gudbin karin.',
    });
  }
};

// GET /api/website/orders
exports.listWebsiteOrders = async (req, res) => {
  try {
    const filter = { qandalId: req.user.qandalId };
    if (['pending', 'processing', 'approved', 'rejected'].includes(req.query.status)) filter.status = req.query.status;
    const orders = await WebsiteOrder.find(filter).sort({ createdAt: -1 }).limit(200).lean();
    return res.json({ success: true, count: orders.length, data: orders });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Dalabaadka lama soo qaadi karin.' });
  }
};

// GET /api/website/orders/:id
exports.getWebsiteOrder = async (req, res) => {
  try {
    const order = await WebsiteOrder.findOne({ _id: req.params.id, qandalId: req.user.qandalId }).lean();
    if (!order) return res.status(404).json({ success: false, message: 'Dalabka lama helin.' });
    return res.json({ success: true, data: order });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Dalabka lama soo qaadi karin.' });
  }
};

// POST /api/website/orders/:id/reject
exports.rejectWebsiteOrder = async (req, res) => {
  try {
    const order = await WebsiteOrder.findOne({ _id: req.params.id, qandalId: req.user.qandalId });
    if (!order) return res.status(404).json({ success: false, message: 'Dalabka lama helin.' });
    if (order.status !== 'pending') return res.status(409).json({ success: false, message: 'Dalabkan horay ayaa loo maamulay.' });
    order.status = 'rejected';
    order.adminNote = String(req.body?.adminNote || '').trim();
    order.processedBy = req.user._id;
    order.processedByName = req.user.fullName;
    order.processedAt = new Date();
    await order.save();
    return res.json({ success: true, message: 'Dalabka waa la diiday.', data: { id: order._id, status: order.status } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Dalabka lama diidi karin.' });
  }
};

// POST /api/website/orders/:id/approve
// A short-lived processing claim prevents two admins from approving one order concurrently.
// Stock changes use compensation on standalone MongoDB deployments; replica-set deployments can wrap this unit in a transaction.
exports.approveWebsiteOrder = async (req, res) => {
  const decremented = [];
  let createdSale = null;
  let createdDebt = null;
  let createdCustomer = null;
  let existingCustomerId = null;
  let existingCustomerDebtAdded = 0;
  let claimedOrder = null;
  let finalized = false;

  try {
    const amountPaidInput = Number(req.body?.amountPaid);
    if (!Number.isFinite(amountPaidInput) || amountPaidInput < 0) {
      return res.status(400).json({ success: false, message: 'Geli lacag la bixiyey oo sax ah.' });
    }
    const paymentNote = String(req.body?.paymentNote || '').trim();
    const dueDate = req.body?.dueDate ? new Date(req.body.dueDate) : null;
    if (dueDate && Number.isNaN(dueDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Due date sax ma aha.' });
    }

    // Recover claims left by a crashed worker after a safe timeout, then claim this order atomically.
    const staleBefore = new Date(Date.now() - 10 * 60 * 1000);
    await WebsiteOrder.updateMany(
      { qandalId: req.user.qandalId, status: 'processing', processingAt: { $lt: staleBefore } },
      { $set: { status: 'pending' }, $unset: { processingAt: 1, processingBy: 1 } }
    );
    claimedOrder = await WebsiteOrder.findOneAndUpdate(
      { _id: req.params.id, qandalId: req.user.qandalId, status: 'pending' },
      { $set: { status: 'processing', processingAt: new Date(), processingBy: req.user._id } },
      { returnDocument: 'after' }
    );
    if (!claimedOrder) {
      const existing = await WebsiteOrder.findOne({ _id: req.params.id, qandalId: req.user.qandalId }).select('status');
      if (!existing) return res.status(404).json({ success: false, message: 'Dalabka lama helin.' });
      return res.status(409).json({ success: false, message: 'Dalabkan horay ayaa loo maamulay ama waxaa maamulaya admin kale.' });
    }

    const saleItems = [];
    let total = 0;
    for (const item of claimedOrder.items) {
      const product = await Product.findOne({ _id: item.productId, qandalId: claimedOrder.qandalId });
      if (!product) {
        const error = new Error(`Alaabta ${item.productName} lama helin.`);
        error.statusCode = 409;
        throw error;
      }
      const calculated = calculateWebsiteLine(product, item);
      if (Math.abs(Number(item.unitPrice) - Number(calculated.unitPrice)) > 0.000001) {
        const error = new Error(`Qiimaha ${item.productName} wuu is beddelay tan iyo markii dalabka la sameeyey.`);
        error.statusCode = 409;
        throw error;
      }
      if (Number(item.stockQuantity) > 0 && Math.abs(Number(item.stockQuantity) - Number(calculated.stockQuantity)) > 0.000001) {
        const error = new Error(`Xeerka unit-ka iyo conversion-ka ${item.productName} wuu is beddelay.`);
        error.statusCode = 409;
        throw error;
      }
      saleItems.push(calculated);
      total += calculated.subtotal;
    }
    total = roundMoney(total);
    if (Math.abs(total - claimedOrder.totalAmount) > 0.01) {
      const error = new Error('Qiimaha alaabta wuu is beddelay tan iyo markii dalabka la sameeyey. Dalabka dib uga xaqiiji macmiilka.');
      error.statusCode = 409;
      error.currentTotal = total;
      throw error;
    }
    if (amountPaidInput > total) {
      const error = new Error('Lacagta la bixiyey kama badnaan karto wadarta dalabka.');
      error.statusCode = 400;
      throw error;
    }

    const saleId = newId();

    for (const line of saleItems) {
      const product = await Product.findOne({ _id: line.productId, qandalId: claimedOrder.qandalId });
      const costing = saleLineCosting(product, line.stockQuantity, line.subtotal);
      line.productCategory = costing.productCategory;
      line.productDetails = costing.productDetails;
      line.stockUnitCost = costing.stockUnitCost;
      line.costTotal = costing.costTotal;
      line.grossProfit = costing.grossProfit;

      const consumed = await consumeProductStock({
        product,
        qandalId: claimedOrder.qandalId,
        quantity: line.stockQuantity,
        referenceId: saleId,
        referenceType: 'website_order',
        createdBy: req.user._id,
      });
      line.stockPieceMovements = consumed.movements;
      decremented.push({ productId: line.productId, amount: line.stockQuantity, movements: consumed.movements });
    }

    const { debtAmount, paymentStatus } = paymentStatusFor(total, amountPaidInput);
    const invoiceNumber = await nextInvoiceNumber(claimedOrder.qandalId);
    createdSale = await Sale.create({
      _id: saleId,
      qandalId: claimedOrder.qandalId,
      invoiceNumber,
      customerName: claimedOrder.customerName,
      customerPhone: claimedOrder.customerPhone,
      items: orderItemsForSale(saleItems),
      totalAmount: total,
      amountPaid: amountPaidInput,
      debtAmount,
      paymentStatus,
      paymentNote: paymentNote || claimedOrder.customerNote || 'Dalab website QANDAL',
      createdBy: req.user._id,
      createdByName: req.user.fullName,
    });

    if (debtAmount > 0) {
      const existingCustomer = await Customer.findOne({ qandalId: claimedOrder.qandalId, phone: claimedOrder.customerPhone });
      if (existingCustomer) {
        existingCustomer.currentDebt = Number(existingCustomer.currentDebt || 0) + debtAmount;
        await existingCustomer.save();
        existingCustomerId = existingCustomer._id;
        existingCustomerDebtAdded = debtAmount;
        createdSale.customerId = existingCustomer._id;
      } else {
        createdCustomer = await Customer.create({
          qandalId: claimedOrder.qandalId,
          name: claimedOrder.customerName,
          phone: claimedOrder.customerPhone,
          currentDebt: debtAmount,
        });
        createdSale.customerId = createdCustomer._id;
      }
      await createdSale.save();
      createdDebt = await Debt.create({
        qandalId: claimedOrder.qandalId,
        type: 'customer_debt',
        customerId: createdSale.customerId,
        partyName: claimedOrder.customerName,
        partyPhone: claimedOrder.customerPhone,
        saleId: createdSale._id,
        title: `Iibka Invoice ${invoiceNumber} (Website Order ${claimedOrder.orderNumber})`,
        originalAmount: debtAmount,
        remainingAmount: debtAmount,
        status: 'active',
        dueDate,
        notes: paymentNote || 'Deyn ka timid dalabka website-ka QANDAL',
      });
    }

    const updatedOrder = await WebsiteOrder.findOneAndUpdate(
      { _id: claimedOrder._id, qandalId: req.user.qandalId, status: 'processing' },
      {
        $set: {
          status: 'approved',
          paymentStatus,
          amountPaid: amountPaidInput,
          saleId: createdSale._id,
          adminNote: paymentNote,
          processedBy: req.user._id,
          processedByName: req.user.fullName,
          processedAt: new Date(),
          totalAmount: total,
          items: orderItemsForSale(saleItems),
        },
        $unset: { processingAt: 1, processingBy: 1 },
      },
      { returnDocument: 'after' }
    );
    if (!updatedOrder) {
      const error = new Error('Dalabkan horay ayaa loo ansixiyey.');
      error.statusCode = 409;
      throw error;
    }
    finalized = true;
    return res.json({
      success: true,
      message: `Dalabka waa la ansixiyey; ${invoiceNumber} ayaa la abuuray, stock-gana waa laga jaray.`,
      data: {
        orderId: claimedOrder._id,
        orderNumber: claimedOrder.orderNumber,
        saleId: createdSale._id,
        invoiceNumber,
        totalAmount: total,
        amountPaid: amountPaidInput,
        debtAmount,
        paymentStatus,
        receiptReference: claimedOrder.orderNumber,
      },
    });
  } catch (error) {
    console.error('[approve website order]', error);
    if (!finalized) {
      if (createdDebt) await Debt.deleteOne({ _id: createdDebt._id }).catch(() => {});
      if (createdSale) await Sale.deleteOne({ _id: createdSale._id }).catch(() => {});
      if (createdCustomer) await Customer.deleteOne({ _id: createdCustomer._id }).catch(() => {});
      if (existingCustomerId && existingCustomerDebtAdded > 0) {
        await Customer.updateOne({ _id: existingCustomerId, qandalId: req.user.qandalId }, { $inc: { currentDebt: -existingCustomerDebtAdded } }).catch(() => {});
      }
      for (const change of decremented.reverse()) {
        await restoreProductStock({ productId: change.productId, qandalId: req.user.qandalId, quantity: change.amount, movements: change.movements }).catch(() => {});
      }
      if (claimedOrder) {
        await WebsiteOrder.updateOne(
          { _id: claimedOrder._id, qandalId: req.user.qandalId, status: 'processing' },
          { $set: { status: 'pending' }, $unset: { processingAt: 1, processingBy: 1 } }
        ).catch(() => {});
      }
    }
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : 'Dalabka lama ansixin karin. Fadlan hubi logs-ka backend-ka.',
      ...(error.currentTotal !== undefined ? { currentTotal: error.currentTotal } : {}),
    });
  }
};


// GET /api/website/orders/status/:reference
exports.getPublicOrderStatus = async (req, res) => {
  try {
    const reference = String(req.params.reference || '').trim();
    if (!reference) {
      return res.status(400).json({ success: false, message: 'Reference is required.' });
    }
    const order = await WebsiteOrder.findOne({ orderNumber: reference }).select(
      'orderNumber status paymentStatus totalAmount amountPaid processedAt createdAt adminNote deliveryMethod customerName customerPhone items'
    ).lean();
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }
    return res.json({
      success: true,
      data: {
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        totalAmount: order.totalAmount,
        amountPaid: order.amountPaid,
        processedAt: order.processedAt,
        adminNote: order.adminNote,
        customerName: order.status === 'approved' ? order.customerName : '',
        customerPhone: order.status === 'approved' ? order.customerPhone : '',
        deliveryMethod: order.status === 'approved' ? order.deliveryMethod : '',
        createdAt: order.createdAt,
        items: order.status === 'approved' ? order.items : [],
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Could not fetch order status.' });
  }
};

