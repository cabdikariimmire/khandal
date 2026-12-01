const Expense = require('../models/Expense');

const getExpenses = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { category, startDate, endDate } = req.query;

    const filter = { qandalId };
    if (category && category !== 'all') filter.category = category;

    if (startDate || endDate) {
      filter.expenseDate = {};
      if (startDate) filter.expenseDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.expenseDate.$lte = end;
      }
    }

    const expenses = await Expense.find(filter).sort({ expenseDate: -1 });

    return res.json({
      success: true,
      count: expenses.length,
      data: expenses,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const createExpense = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { title, category, amount, notes, expenseDate } = req.body;

    if (!title || amount === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan geli sababta kharashka iyo lacagta.',
      });
    }

    const expense = await Expense.create({
      qandalId,
      title: title.trim(),
      category: category ? category.trim() : 'Guud',
      amount: Number(amount) || 0,
      notes: notes || '',
      expenseDate: expenseDate || new Date(),
      recordedBy: req.user._id,
      recordedByName: req.user.fullName,
    });

    return res.status(201).json({
      success: true,
      message: `Kharashka '${expense.title}' si guul leh ayaa loo diiwaangeliyey.`,
      data: expense,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const deleteExpense = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const expense = await Expense.findOneAndDelete({ _id: req.params.id, qandalId });

    if (!expense) {
      return res.status(404).json({ success: false, message: 'Kharashkan lama helin.' });
    }

    return res.json({
      success: true,
      message: 'Kharashka waa la tirtiray.',
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getExpenses,
  createExpense,
  deleteExpense,
};
