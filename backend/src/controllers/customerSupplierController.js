const Customer = require('../models/Customer');
const Supplier = require('../models/Supplier');
const Debt = require('../models/Debt');

const roundMoney = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const normalizePhoneDigits = (value) => String(value || '').replace(/\D/g, '');

// Ensure every customer_debt record for this qandal is linked to a real Customer document
const backfillCustomersFromDebts = async (qandalId) => {
  const [existingCustomers, customerDebts] = await Promise.all([
    Customer.find({ qandalId }).lean(),
    Debt.find({ qandalId, type: 'customer_debt' }).lean(),
  ]);

  const customerById = new Map(existingCustomers.map((c) => [String(c._id), c]));
  const unlinkedDebts = customerDebts.filter(
    (d) => (!d.customerId || !customerById.has(String(d.customerId))) && String(d.partyName || '').trim()
  );

  if (unlinkedDebts.length === 0) return;

  const workingCustomers = [...existingCustomers];

  for (const debt of unlinkedDebts) {
    const cleanName = String(debt.partyName || '').trim();
    const cleanPhone = String(debt.partyPhone || '').trim();
    const targetPhoneDigits = normalizePhoneDigits(cleanPhone);
    const targetNameLower = cleanName.toLowerCase();

    let matched = workingCustomers.find((c) => {
      const cPhoneDigits = normalizePhoneDigits(c.phone);
      if (targetPhoneDigits && cPhoneDigits && targetPhoneDigits === cPhoneDigits) return true;
      return String(c.name || '').trim().toLowerCase() === targetNameLower;
    });

    if (!matched) {
      const created = await Customer.create({
        qandalId,
        name: cleanName,
        phone: cleanPhone,
        currentDebt: 0,
        notes: 'Si toos ah looga soo wareejiyey Deymaha (Auto-synced from Debts)',
      });
      matched = created.toObject();
      workingCustomers.push(matched);
    } else if (!matched.phone && cleanPhone) {
      await Customer.updateOne({ _id: matched._id, qandalId }, { $set: { phone: cleanPhone } });
      matched.phone = cleanPhone;
    }

    await Debt.updateOne({ _id: debt._id, qandalId }, { $set: { customerId: matched._id } });
  }
};

// CUSTOMERS
const getCustomers = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    await backfillCustomersFromDebts(qandalId);

    const customers = await Customer.find({ qandalId }).sort({ name: 1 }).lean();
    const balances = await Debt.aggregate([
      { $match: { qandalId, type: 'customer_debt', status: 'active', customerId: { $ne: null } } },
      { $group: { _id: '$customerId', total: { $sum: '$remainingAmount' } } },
    ]);
    const balanceByCustomer = new Map(balances.map((row) => [String(row._id), roundMoney(row.total)]));
    const normalizedCustomers = customers.map((customer) => ({
      ...customer,
      currentDebt: Math.max(0, balanceByCustomer.get(String(customer._id)) || 0),
    }));
    return res.json({ success: true, data: normalizedCustomers });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const createCustomer = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { name, phone, address, notes } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Fadlan geli magaca macmiilka.' });
    }

    const customer = await Customer.create({
      qandalId,
      name: name.trim(),
      phone: phone || '',
      address: address || '',
      notes: notes || '',
    });

    return res.status(201).json({
      success: true,
      message: `Macmiilka '${customer.name}' waa la diiwaangeliyey.`,
      data: customer,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// SUPPLIERS
const getSuppliers = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const suppliers = await Supplier.find({ qandalId }).sort({ name: 1 }).lean();
    const balances = await Debt.aggregate([
      { $match: { qandalId, type: 'supplier_payable', status: 'active', supplierId: { $ne: null } } },
      { $group: { _id: '$supplierId', total: { $sum: '$remainingAmount' } } },
    ]);
    const balanceBySupplier = new Map(balances.map((row) => [String(row._id), roundMoney(row.total)]));
    const normalizedSuppliers = suppliers.map((supplier) => ({
      ...supplier,
      currentPayable: Math.max(0, balanceBySupplier.get(String(supplier._id)) || 0),
    }));
    return res.json({ success: true, data: normalizedSuppliers });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const createSupplier = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { name, companyName, phone, address, notes } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Fadlan geli magaca alaab-qeybiyaha.' });
    }

    const supplier = await Supplier.create({
      qandalId,
      name: name.trim(),
      companyName: companyName || '',
      phone: phone || '',
      address: address || '',
      notes: notes || '',
    });

    return res.status(201).json({
      success: true,
      message: `Alaab-qeybiye '${supplier.name}' waa la diiwaangeliyey.`,
      data: supplier,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getCustomers,
  createCustomer,
  getSuppliers,
  createSupplier,
};
