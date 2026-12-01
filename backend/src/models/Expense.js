const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  qandalId: {
    type: String,
    ref: 'Qandal',
    required: true,
    index: true,
  },
  title: {
    type: String,
    required: [true, 'Fadlan geli sababta kharashka'],
    trim: true,
  },
  category: {
    type: String,
    default: 'Guud',
    trim: true,
  },
  amount: {
    type: Number,
    required: [true, 'Fadlan geli qaddarka'],
    default: 0,
  },
  expenseDate: {
    type: Date,
    default: Date.now,
  },
  recordedBy: {
    type: String,
    ref: 'User',
    default: null,
  },
  recordedByName: {
    type: String,
    default: '',
  },
  notes: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

expenseSchema.index({ qandalId: 1, expenseDate: -1 });

module.exports = mongoose.models.Expense || mongoose.model('Expense', expenseSchema);
