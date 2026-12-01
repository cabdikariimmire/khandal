const mongoose = require('mongoose');

const debtSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  qandalId: {
    type: String,
    ref: 'Qandal',
    required: true,
    index: true,
  },
  type: {
    type: String,
    required: true,
  },
  partyName: {
    type: String,
    required: true,
    trim: true,
  },
  partyPhone: {
    type: String,
    default: '',
    trim: true,
  },
  title: {
    type: String,
    required: true,
    trim: true,
  },
  customerId: {
    type: String,
    ref: 'Customer',
    default: null,
  },
  supplierId: {
    type: String,
    ref: 'Supplier',
    default: null,
  },
  saleId: {
    type: String,
    ref: 'Sale',
    default: null,
  },
  originalAmount: {
    type: Number,
    default: 0,
  },
  remainingAmount: {
    type: Number,
    default: 0,
  },
  status: {
    type: String,
    default: 'active',
  },
  dueDate: {
    type: Date,
    default: null,
  },
  payments: {
    type: Array,
    default: [],
  },
  notes: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

debtSchema.index({ qandalId: 1, type: 1, status: 1 });

module.exports = mongoose.models.Debt || mongoose.model('Debt', debtSchema);
