const Debt = require('../models/Debt');
const Customer = require('../models/Customer');
const Supplier = require('../models/Supplier');

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const syncPartyBalance = async ({ qandalId, type, customerId, supplierId }) => {
  const match = {
    qandalId,
    type,
    status: 'active',
    ...(type === 'customer_debt' ? { customerId } : { supplierId }),
  };
  const result = await Debt.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: '$remainingAmount' } } },
  ]);
  const total = roundMoney(result[0]?.total || 0);

  if (type === 'customer_debt' && customerId) {
    await Customer.updateOne({ _id: customerId, qandalId }, { $set: { currentDebt: total } });
  }
  if (type === 'supplier_payable' && supplierId) {
    await Supplier.updateOne({ _id: supplierId, qandalId }, { $set: { currentPayable: total } });
  }
  return total;
};

// @desc    Get all debts for current Qandal
// @route   GET /api/debts
// @access  Qandal users with debts module
const getDebts = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { type, status, search } = req.query;

    const filter = { qandalId };
    if (type && type !== 'all') filter.type = type;
    if (status && status !== 'all') filter.status = status;
    if (search) {
      filter.$or = [
        { partyName: { $regex: search, $options: 'i' } },
        { title: { $regex: search, $options: 'i' } },
        { partyPhone: { $regex: search, $options: 'i' } },
      ];
    }

    const debts = await Debt.find(filter).sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: debts.length,
      data: debts,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create manual debt (e.g. Supplier invoice or customer direct credit)
// @route   POST /api/debts
// @access  Qandal users with debts module
const createDebt = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const {
      type,
      partyName,
      partyPhone,
      customerId,
      supplierId,
      title,
      amount,
      dueDate,
      notes,
    } = req.body;

    if (!type || !partyName || !title || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan geli nooca, qofka/shirkadda, cinwaanka iyo lacagta.',
      });
    }

    const total = Number(amount);

    const debt = await Debt.create({
      qandalId,
      type,
      customerId: customerId || null,
      supplierId: supplierId || null,
      partyName: partyName.trim(),
      partyPhone: partyPhone || '',
      title: title.trim(),
      originalAmount: total,
      remainingAmount: total,
      status: 'active',
      dueDate: dueDate || null,
      notes: notes || '',
    });

    if (type === 'customer_debt' && customerId) {
      await Customer.findOneAndUpdate(
        { _id: customerId, qandalId },
        { $inc: { currentDebt: total } }
      );
    } else if (type === 'supplier_payable' && supplierId) {
      await Supplier.findOneAndUpdate(
        { _id: supplierId, qandalId },
        { $inc: { currentPayable: total } }
      );
    }

    return res.status(201).json({
      success: true,
      message: 'Deynta cusub si guul leh ayaa loo diiwaangeliyey.',
      data: debt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Record repayment on a debt (Customer paying back or paying supplier)
// @route   POST /api/debts/:id/pay
// @access  Qandal users with debts module
const recordDebtPayment = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { amount, paymentNote } = req.body;

    const payAmount = Number(amount);
    if (!payAmount || payAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan geli qaddar lacageed oo sax ah.',
      });
    }

    const debt = await Debt.findOne({ _id: req.params.id, qandalId });
    if (!debt) {
      return res.status(404).json({ success: false, message: 'Deyntan lama helin.' });
    }

    if (debt.status === 'cleared') {
      return res.status(400).json({
        success: false,
        message: 'Deyntan horay ayaa loo wada bixiyey (Cleared).',
      });
    }

    const actualPayment = roundMoney(Math.min(payAmount, debt.remainingAmount));
    debt.remainingAmount = roundMoney(debt.remainingAmount - actualPayment);

    if (debt.remainingAmount <= 0.005) {
      debt.remainingAmount = 0;
      debt.status = 'cleared';
    }

    debt.payments.push({
      amount: actualPayment,
      paymentDate: new Date(),
      paymentNote: paymentNote || '',
      receivedBy: req.user._id,
      receivedByName: req.user.fullName,
    });

    await debt.save();

    // Recalculate the party balance from all active debts so a cleared payment
    // can never remain visible because of a stale/rounded Customer field.
    if (debt.type === 'customer_debt' && debt.customerId) {
      await syncPartyBalance({ qandalId, type: debt.type, customerId: debt.customerId });
    } else if (debt.type === 'supplier_payable' && debt.supplierId) {
      await syncPartyBalance({ qandalId, type: debt.type, supplierId: debt.supplierId });
    }

    return res.json({
      success: true,
      message: `Bixinta $${actualPayment} si guul leh ayaa loo diiwaangeliyey. Hadhaaga: $${debt.remainingAmount}`,
      data: debt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get debt summary for current Qandal
// @route   GET /api/debts/summary
// @access  Qandal users with debts module
const getDebtSummary = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;

    const customerDebts = await Debt.aggregate([
      { $match: { qandalId, type: 'customer_debt', status: 'active' } },
      { $group: { _id: null, total: { $sum: '$remainingAmount' }, count: { $sum: 1 } } },
    ]);

    const supplierPayables = await Debt.aggregate([
      { $match: { qandalId, type: 'supplier_payable', status: 'active' } },
      { $group: { _id: null, total: { $sum: '$remainingAmount' }, count: { $sum: 1 } } },
    ]);

    return res.json({
      success: true,
      data: {
        totalCustomerDebt: customerDebts[0] ? customerDebts[0].total : 0,
        customerDebtCount: customerDebts[0] ? customerDebts[0].count : 0,
        totalSupplierPayable: supplierPayables[0] ? supplierPayables[0].total : 0,
        supplierPayableCount: supplierPayables[0] ? supplierPayables[0].count : 0,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update debt due date (ballanta bixinta deynta)
// @route   PATCH /api/debts/:id/due-date
// @access  Qandal users with debts module
const updateDebtDueDate = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { dueDate } = req.body;

    const debt = await Debt.findOne({ _id: req.params.id, qandalId });
    if (!debt) {
      return res.status(404).json({ success: false, message: 'Deynta lama helin.' });
    }

    debt.dueDate = dueDate ? new Date(dueDate) : null;
    await debt.save();

    return res.json({
      success: true,
      message: 'Taariikhda ballanta bixinta si guul leh ayaa loo beddelay.',
      data: debt,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getDebts,
  createDebt,
  recordDebtPayment,
  getDebtSummary,
  updateDebtDueDate,
};
