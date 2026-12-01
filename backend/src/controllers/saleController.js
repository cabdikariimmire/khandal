const { newId } = require('../config/mysqlEngine');
const Sale = require('../models/Sale');
const Product = require('../models/Product');
const Customer = require('../models/Customer');
const Debt = require('../models/Debt');
const { calculateInventorySale } = require('../utils/inventoryRules');
const { consumeProductStock, restoreProductStock } = require('../utils/stockPieceLedger');
const { saleLineCosting, roundMoney } = require('../utils/profitReport');
const { checkSaleVoidEligibility } = require('../utils/saleVoidRules');
const { checkOfflineSyncEligibility } = require('../utils/offlinePolicy');

// @desc    Get all sales for current Qandal
// @route   GET /api/sales
// @access  Qandal users with sales module
const getSales = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { startDate, endDate, customerId, paymentStatus } = req.query;

    const filter = { qandalId };

    if (customerId) filter.customerId = customerId;
    if (paymentStatus && paymentStatus !== 'all') filter.paymentStatus = paymentStatus;

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const sales = await Sale.find(filter).sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: sales.length,
      data: sales,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

// @desc    Get single sale by ID
// @route   GET /api/sales/:id
// @access  Qandal users
const getSaleById = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const sale = await Sale.findOne({ _id: req.params.id, qandalId });

    if (!sale) {
      return res.status(404).json({ success: false, message: 'Iibkan lama helin.' });
    }

    return res.json({
      success: true,
      data: sale,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Core internal sale execution logic
 * Supports online POS sales, offline PWA sales, timestamp preservation,
 * idempotency checks, atomic stock deduction, and debt tracking.
 */
const executeCreateSale = async ({ qandalId, user, payload = {} }) => {
  let appliedStockChanges = [];
  let saleCreated = false;

  try {
    const {
      customerId,
      customerName,
      customerPhone,
      items,
      amountPaid,
      paymentNote,
      dueDate,
      idempotencyKey,
      isPending,
      paymentStatus: explicitPaymentStatus,
      isOfflineSale,
      isOfflineSync,
      offlineCreatedAt,
      invoiceNumber: clientInvoiceNumber,
    } = payload;

    if (!items || !Array.isArray(items) || items.length === 0) {
      const err = new Error('Fadlan ku dar ugu yaraan hal alaab oo la iibinayo.');
      err.statusCode = 400;
      throw err;
    }

    const cleanIdempotencyKey = idempotencyKey ? String(idempotencyKey).trim() : null;
    if (cleanIdempotencyKey) {
      const existingSale = await Sale.findOne({ qandalId, idempotencyKey: cleanIdempotencyKey });
      if (existingSale) {
        return {
          duplicate: true,
          message: 'Iibkan hore ayaa loo diiwaangeliyey.',
          sale: existingSale,
          customer: null,
        };
      }
    }

    // 72-hour offline policy check & historical timestamp resolution
    const isOffline = Boolean(isOfflineSale || isOfflineSync || offlineCreatedAt);
    let resolvedCreatedAt = null;
    if (offlineCreatedAt) {
      const eligibility = checkOfflineSyncEligibility(offlineCreatedAt);
      if (!eligibility.eligible) {
        const err = new Error(eligibility.message);
        err.statusCode = 400;
        err.isOfflinePolicyViolation = true;
        throw err;
      }
      const parsedDate = new Date(offlineCreatedAt);
      if (!Number.isNaN(parsedDate.getTime())) {
        resolvedCreatedAt = parsedDate;
      }
    }

    // 1. Resolve each sale unit and validate everything before changing stock.
    let subtotalBeforeDiscount = 0;
    let itemDiscountTotal = 0;
    let subtotalAfterItemDiscounts = 0;
    const processedItems = [];
    const stockChanges = [];
    const requestedStockByProduct = new Map();

    for (const item of items) {
      const product = await Product.findOne({ _id: item.productId, qandalId });
      if (!product) {
        const err = new Error(`Alaabta ID '${item.productId}' kuma jirto bakhaarkaaga.`);
        err.statusCode = 404;
        throw err;
      }

      if (product.status === 'inactive') {
        const err = new Error(`Alaabta '${product.name}' waa inactive.`);
        err.statusCode = 400;
        throw err;
      }

      const sale = calculateInventorySale(product, item);
      const saleRule = sale.unit;
      const rawSubtotal = roundMoney(sale.subtotal);
      const itemDiscount = roundMoney(Math.max(0, Number(item.discountAmount) || 0));
      if (itemDiscount > rawSubtotal + 0.000001) {
        const err = new Error(`Qiima dhimista '${product.name}' kama badnaan karto qiimaha sheyga ($${rawSubtotal.toFixed(2)}).`);
        err.statusCode = 400;
        throw err;
      }
      const afterItemSubtotal = roundMoney(Math.max(0, rawSubtotal - itemDiscount));
      const stockQuantityUsed = sale.stockQuantity;
      const qty = sale.quantity;
      const unitPrice = (sale.unitPrice ?? Number(saleRule.price ?? product.sellingPrice)) || 0;
      const isAmountSale = sale.isAmountSale;

      if (!Number.isFinite(stockQuantityUsed) || stockQuantityUsed <= 0) {
        const err = new Error(`Qiimaha/unit-ka '${product.name}' sax ma aha.`);
        err.statusCode = 400;
        throw err;
      }

      const key = String(product._id);
      const cumulativeRequested = (requestedStockByProduct.get(key) || 0) + stockQuantityUsed;
      requestedStockByProduct.set(key, cumulativeRequested);

      if (product.stockQuantity < cumulativeRequested - 0.000001) {
        const err = new Error(`Stock-ga alaabta '${product.name}' kuma filna! Hadda waxaa yaalla ${product.stockQuantity} ${product.stockUnit || product.unit}, waxaadna codsatay ${cumulativeRequested} ${product.stockUnit || product.unit}.`);
        err.statusCode = 400;
        throw err;
      }

      subtotalBeforeDiscount = roundMoney(subtotalBeforeDiscount + rawSubtotal);
      itemDiscountTotal = roundMoney(itemDiscountTotal + itemDiscount);
      subtotalAfterItemDiscounts = roundMoney(subtotalAfterItemDiscounts + afterItemSubtotal);

      processedItems.push({
        product,
        productId: product._id,
        productName: product.name,
        unit: saleRule.name,
        saleUnit: saleRule.name,
        quantity: qty,
        unitPrice,
        rawSubtotal,
        discountAmount: itemDiscount,
        lineTotalAfterItemDiscount: afterItemSubtotal,
        subtotal: afterItemSubtotal,
        stockQuantity: stockQuantityUsed,
        isAmountSale,
      });
      stockChanges.push({ product, stockQuantityUsed, pieceId: item.pieceId || null, itemIndex: processedItems.length - 1 });
    }

    const parsedOrderDiscount = roundMoney(Math.max(0, Number(payload.orderDiscount ?? payload.discountAmount) || 0));
    if (parsedOrderDiscount > subtotalAfterItemDiscounts + 0.000001) {
      const err = new Error(`Qiima dhimista guud kama badnaan karto wadarta rasiidka ($${subtotalAfterItemDiscounts.toFixed(2)}).`);
      err.statusCode = 400;
      throw err;
    }

    const calculatedTotal = roundMoney(Math.max(0, subtotalAfterItemDiscounts - parsedOrderDiscount));
    const totalDiscount = roundMoney(itemDiscountTotal + parsedOrderDiscount);

    // Allocate overall order discount across lines so Reports COGS & Revenue stay exact.
    let remainingOrderDiscount = parsedOrderDiscount;
    const finalizedItems = processedItems.map((entry, idx) => {
      const { product, ...itemData } = entry;
      let allocatedOrderDiscount = 0;
      if (parsedOrderDiscount > 0 && subtotalAfterItemDiscounts > 0) {
        if (idx === processedItems.length - 1) {
          allocatedOrderDiscount = roundMoney(Math.min(itemData.lineTotalAfterItemDiscount, remainingOrderDiscount));
        } else {
          allocatedOrderDiscount = roundMoney((itemData.lineTotalAfterItemDiscount / subtotalAfterItemDiscounts) * parsedOrderDiscount);
          allocatedOrderDiscount = Math.min(itemData.lineTotalAfterItemDiscount, remainingOrderDiscount, allocatedOrderDiscount);
          remainingOrderDiscount = roundMoney(remainingOrderDiscount - allocatedOrderDiscount);
        }
      }
      const netLineRevenue = roundMoney(Math.max(0, itemData.lineTotalAfterItemDiscount - allocatedOrderDiscount));
      const costing = saleLineCosting(product, itemData.stockQuantity, netLineRevenue);
      return {
        ...itemData,
        allocatedOrderDiscount,
        subtotal: netLineRevenue,
        productCategory: costing.productCategory,
        productDetails: costing.productDetails,
        stockUnitCost: costing.stockUnitCost,
        costTotal: costing.costTotal,
        grossProfit: costing.grossProfit,
      };
    });

    for (const change of stockChanges) {
      change.processedItem = finalizedItems[change.itemIndex];
    }

    const saleId = newId();

    // Deduct stock only after every line passes validation.
    for (const change of stockChanges) {
      const result = await consumeProductStock({
        product: change.product,
        qandalId,
        quantity: change.stockQuantityUsed,
        referenceId: saleId,
        referenceType: 'sale',
        pieceId: change.pieceId,
        createdBy: user?._id,
      });
      change.processedItem.stockPieceMovements = result.movements;
      appliedStockChanges.push({
        productId: change.product._id,
        stockQuantityUsed: change.stockQuantityUsed,
        movements: result.movements,
      });
    }

    const isPendingSale = Boolean(isPending) || explicitPaymentStatus === 'pending';
    const paid = isPendingSale ? 0 : roundMoney(Math.max(0, Number(amountPaid) || 0));
    const debt = isPendingSale ? 0 : roundMoney(Math.max(0, calculatedTotal - paid));

    let paymentStatus = 'paid';
    if (isPendingSale) {
      paymentStatus = 'pending';
    } else if (debt <= 0) {
      paymentStatus = 'paid';
    } else if (paid <= 0) {
      paymentStatus = 'debt';
    } else {
      paymentStatus = 'partial';
    }

    // Generate Invoice Number (e.g. INV-1001)
    const salesCount = await Sale.countDocuments({ qandalId });
    const invoiceNumber = `INV-${1000 + salesCount + 1}`;

    const cleanName = customerName && customerName.trim() ? customerName.trim() : '';
    const cleanPhone = String(customerPhone || '').trim();
    const clientName = cleanName || (isPendingSale ? 'Macmiil (Pending)' : 'Macmiil Toos ah (Walk-in)');

    // 2. Create Sale Record
    const saleDoc = {
      _id: saleId,
      qandalId,
      invoiceNumber,
      ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
      customerId: customerId || null,
      customerName: clientName,
      customerPhone: cleanPhone,
      items: finalizedItems,
      subtotalBeforeDiscount,
      itemDiscountTotal,
      orderDiscount: parsedOrderDiscount,
      discountAmount: totalDiscount,
      totalAmount: calculatedTotal,
      amountPaid: paid,
      debtAmount: debt,
      paymentStatus,
      paymentNote: paymentNote || '',
      createdBy: user?._id,
      createdByName: user?.fullName || '',
      ...(isOffline ? { isOfflineSync: true, isOfflineSale: true } : {}),
      ...(resolvedCreatedAt ? { createdAt: resolvedCreatedAt, offlineCreatedAt: resolvedCreatedAt } : {}),
      ...(clientInvoiceNumber ? { offlineInvoiceNumber: String(clientInvoiceNumber).trim() } : {}),
    };

    const sale = await Sale.create(saleDoc);
    saleCreated = true;

    // 3. If there is debt, create Debt record and update/create Customer record
    let createdOrUpdatedCustomer = null;
    if (debt > 0) {
      let finalCustomerId = customerId;

      if (!finalCustomerId && cleanName) {
        const allQandalCustomers = await Customer.find({ qandalId });
        const normalizedPhone = cleanPhone.toLowerCase();
        const normalizedName = cleanName.toLowerCase();
        const existingCustomer = allQandalCustomers.find((c) => {
          const cPhone = String(c.phone || '').trim().toLowerCase();
          const cName = String(c.name || '').trim().toLowerCase();
          if (normalizedPhone && cPhone && cPhone === normalizedPhone) return true;
          if (!normalizedPhone && cName === normalizedName) return true;
          if (normalizedName && cName === normalizedName && (!cPhone || cPhone === normalizedPhone)) return true;
          return false;
        });

        if (existingCustomer) {
          existingCustomer.currentDebt = roundMoney(Number(existingCustomer.currentDebt || 0) + debt);
          if (cleanPhone) existingCustomer.phone = cleanPhone;
          await existingCustomer.save();
          createdOrUpdatedCustomer = existingCustomer;
          finalCustomerId = existingCustomer._id;
        } else {
          const newCustomer = await Customer.create({
            qandalId,
            name: cleanName,
            phone: cleanPhone,
            currentDebt: debt,
          });
          createdOrUpdatedCustomer = newCustomer;
          finalCustomerId = newCustomer._id;
        }
        sale.customerId = finalCustomerId;
        await sale.save();
      } else if (finalCustomerId) {
        createdOrUpdatedCustomer = await Customer.findOneAndUpdate(
          { _id: finalCustomerId, qandalId },
          {
            $inc: { currentDebt: debt },
            ...(cleanPhone ? { $set: { phone: cleanPhone } } : {}),
          },
          { new: true }
        );
      }

      await Debt.create({
        qandalId,
        type: 'customer_debt',
        customerId: finalCustomerId || null,
        partyName: clientName,
        partyPhone: cleanPhone,
        saleId: sale._id,
        title: `Iibka Invoice ${invoiceNumber}`,
        originalAmount: debt,
        remainingAmount: debt,
        status: 'active',
        dueDate: dueDate ? new Date(dueDate) : null,
        notes: paymentNote || (isOffline ? 'Iib deyn ah (Offline sync)' : 'Iib deyn ah'),
        ...(resolvedCreatedAt ? { createdAt: resolvedCreatedAt } : {}),
      });
    }

    return {
      duplicate: false,
      sale,
      customer: createdOrUpdatedCustomer,
      isPendingSale,
    };
  } catch (error) {
    if (!saleCreated && appliedStockChanges.length > 0) {
      await Promise.all(appliedStockChanges.map((change) => restoreProductStock({
        productId: change.productId,
        qandalId,
        quantity: change.stockQuantityUsed,
        movements: change.movements,
      }))).catch((rollbackError) => console.error('[createSale rollback Error]:', rollbackError));
    }
    const requestIdempotencyKey = payload?.idempotencyKey;
    if (error?.code === 11000 && requestIdempotencyKey) {
      const duplicateSale = await Sale.findOne({ qandalId, idempotencyKey: String(requestIdempotencyKey).trim() });
      if (duplicateSale) {
        return {
          duplicate: true,
          message: 'Iibkan hore ayaa loo diiwaangeliyey.',
          sale: duplicateSale,
          customer: null,
        };
      }
    }
    throw error;
  }
};

// @desc    Create new Sale (POS / Invoicing with automatic stock deduction and debt tracking)
// @route   POST /api/sales
// @access  Qandal users with sales permission
const createSale = async (req, res) => {
  try {
    const result = await executeCreateSale({
      qandalId: req.user.qandalId,
      user: req.user,
      payload: req.body,
    });

    if (result.duplicate) {
      return res.json({
        success: true,
        duplicate: true,
        message: result.message || 'Iibkan hore ayaa loo diiwaangeliyey.',
        data: result.sale,
      });
    }

    return res.status(201).json({
      success: true,
      message: result.isPendingSale
        ? `Dalabka ${result.sale.invoiceNumber} waxaa la geliyey Pending (Sugitaan).`
        : `Iibka ${result.sale.invoiceNumber} si guul leh ayaa loo diiwaangeliyey.`,
      data: result.sale,
      customer: result.customer,
    });
  } catch (error) {
    console.error('[createSale Error]:', error);
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

// @desc    Batch sync offline sales from PWA clients with idempotency & policy check
// @route   POST /api/sales/sync-batch
// @access  Qandal users with sales permission
const syncOfflineSalesBatch = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const sales = req.body?.sales;

    if (!sales || !Array.isArray(sales)) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan soo dir liiska iibyada (sales array).',
      });
    }

    let processedCount = 0;
    let duplicateCount = 0;
    const results = [];

    for (const item of sales) {
      const itemKey = item.idempotencyKey ? String(item.idempotencyKey).trim() : null;

      try {
        // 1. Idempotency check before processing
        if (itemKey) {
          const existing = await Sale.findOne({ qandalId, idempotencyKey: itemKey });
          if (existing) {
            duplicateCount++;
            results.push({
              idempotencyKey: itemKey,
              status: 'synced',
              duplicate: true,
              saleId: existing._id,
              invoiceNumber: existing.invoiceNumber,
              createdAt: existing.createdAt,
              message: 'Iibkan hore ayaa loo diiwaangeliyey (Duplicate skipped).',
            });
            continue;
          }
        }

        // 2. Check 72-hour offline policy
        if (item.offlineCreatedAt) {
          const eligibility = checkOfflineSyncEligibility(item.offlineCreatedAt);
          if (!eligibility.eligible) {
            results.push({
              idempotencyKey: itemKey,
              status: 'rejected',
              duplicate: false,
              reason: 'policy_72h_expired',
              message: eligibility.message,
            });
            continue;
          }
        }

        // 3. Execute sale creation
        const creationResult = await executeCreateSale({
          qandalId,
          user: req.user,
          payload: {
            ...item,
            isOfflineSale: true,
            isOfflineSync: true,
            offlineCreatedAt: item.offlineCreatedAt || item.createdAt,
          },
        });

        if (creationResult.duplicate) {
          duplicateCount++;
          results.push({
            idempotencyKey: itemKey,
            status: 'synced',
            duplicate: true,
            saleId: creationResult.sale._id,
            invoiceNumber: creationResult.sale.invoiceNumber,
            createdAt: creationResult.sale.createdAt,
            message: 'Iibkan hore ayaa loo diiwaangeliyey (Duplicate skipped).',
          });
        } else {
          processedCount++;
          results.push({
            idempotencyKey: itemKey,
            status: 'synced',
            duplicate: false,
            saleId: creationResult.sale._id,
            invoiceNumber: creationResult.sale.invoiceNumber,
            createdAt: creationResult.sale.createdAt,
            totalAmount: creationResult.sale.totalAmount,
          });
        }
      } catch (itemErr) {
        console.error('[syncOfflineSalesBatch item Error]:', itemErr);
        results.push({
          idempotencyKey: itemKey,
          status: 'error',
          duplicate: false,
          message: itemErr.message || 'Khalad ayaa dhacay intii lagu guda jiray sync-ka.',
        });
      }
    }

    return res.status(200).json({
      success: true,
      processedCount,
      duplicateCount,
      results,
    });
  } catch (error) {
    console.error('[syncOfflineSalesBatch Error]:', error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Khalad ayaa ku dhacay sync-batch.',
    });
  }
};

// @desc    Approve a pending sale once the customer pays
// @route   PATCH /api/sales/:id/approve
// @access  Qandal users with sales permission
const approvePendingSale = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const sale = await Sale.findOne({ _id: req.params.id, qandalId });
    if (!sale) {
      return res.status(404).json({ success: false, message: 'Dalabkan lama helin.' });
    }
    if (sale.paymentStatus === 'paid') {
      return res.json({ success: true, message: 'Dalabkan hore ayaa loo bixiyey (Approved).', data: sale });
    }
    if (sale.paymentStatus !== 'pending') {
      return res.status(400).json({ success: false, message: 'Keliya dalabyada Pending-ka ah ayaa la Approve-garayn karaa.' });
    }

    sale.paymentStatus = 'paid';
    sale.amountPaid = roundMoney(Number(sale.totalAmount) || 0);
    sale.debtAmount = 0;
    sale.approvedAt = new Date().toISOString();
    sale.approvedBy = req.user._id;
    sale.approvedByName = req.user.fullName;
    if (req.body?.paymentNote) {
      sale.paymentNote = String(req.body.paymentNote).trim();
    } else if (!sale.paymentNote || sale.paymentNote.includes('Pending')) {
      sale.paymentNote = 'Approved (Waa la bixiyey)';
    }

    await sale.save();

    return res.json({
      success: true,
      message: `Dalabka ${sale.invoiceNumber} waa la Approve-gareeyey (Waa la bixiyey)!`,
      data: sale,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

// @desc    Cancel/Void a sale within 24 hours (or cancel a pending sale), restoring stock and reverting debt
// @route   PATCH /api/sales/:id/cancel
// @access  Qandal users with sales permission
const cancelSale = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const sale = await Sale.findOne({ _id: req.params.id, qandalId });
    if (!sale) {
      return res.status(404).json({ success: false, message: 'Iibkan/dalabkan lama helin.' });
    }

    const eligibility = checkSaleVoidEligibility(sale);
    if (!eligibility.eligible) {
      return res.status(400).json({ success: false, message: eligibility.message });
    }

    // 1. Restore product stock for each item in the sale
    for (const item of sale.items || []) {
      const stockQty = Number(item.stockQuantity ?? item.quantity) || 0;
      if (item.productId && stockQty > 0) {
        await restoreProductStock({
          productId: item.productId,
          qandalId,
          quantity: stockQty,
          movements: item.stockPieceMovements || [],
        });
      }
    }

    // 2. If the sale created customer debt, cancel/revert the debt record and customer balance
    if (Number(sale.debtAmount || 0) > 0) {
      const debtDoc = await Debt.findOne({ qandalId, saleId: sale._id });
      let debtToRevert = Number(sale.debtAmount || 0);

      if (debtDoc && debtDoc.status !== 'cancelled') {
        debtDoc.status = 'cancelled';
        debtDoc.notes = (debtDoc.notes ? debtDoc.notes + ' | ' : '') + 'Iibka waa la celiyey/baajiyey (Voided 24h)';
        await debtDoc.save();
        debtToRevert = Number(debtDoc.remainingAmount ?? sale.debtAmount ?? 0);
      }

      if (sale.customerId) {
        const customer = await Customer.findOne({ _id: sale.customerId, qandalId });
        if (customer) {
          customer.currentDebt = Math.max(0, roundMoney(Number(customer.currentDebt || 0) - debtToRevert));
          await customer.save();
        }
      }
    }

    // 3. Mark sale as cancelled/voided
    const isPending = sale.paymentStatus === 'pending';
    sale.paymentStatus = 'cancelled';
    sale.isVoided = true;
    sale.cancelledAt = new Date().toISOString();
    sale.cancelledBy = req.user._id;
    sale.cancelledByName = req.user.fullName;
    sale.cancelReason = (req.body?.reason && String(req.body.reason).trim()) || (isPending ? 'Dalab pending ah oo la baajiyey' : 'Iib khaldan oo dib loo celiyey (24h)');
    await sale.save();

    return res.json({
      success: true,
      message: isPending
        ? `Dalabka ${sale.invoiceNumber} waa la baajiyey, alaabtiina bakhaarka ayaa lagu celiyey.`
        : `Iibka ${sale.invoiceNumber} si guul leh ayaa loo baajiyey/dib loogu celiyey, alaabtiina bakhaarka ayaa lagu celiyey.`,
      data: sale,
    });
  } catch (error) {
    console.error('[cancelSale Error]:', error);
    return res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getSales,
  getSaleById,
  createSale,
  syncOfflineSalesBatch,
  executeCreateSale,
  approvePendingSale,
  cancelPendingSale: cancelSale,
  cancelSale,
  voidSale: cancelSale,
};
