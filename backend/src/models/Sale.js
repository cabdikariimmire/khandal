const mongoose = require('mongoose');

const saleSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  qandalId: {
    type: String,
    ref: 'Qandal',
    required: true,
    index: true,
  },
  invoiceNumber: {
    type: String,
    required: true,
  },
  idempotencyKey: {
    type: String,
    default: null,
  },
  isOfflineSync: {
    type: Boolean,
    default: false,
  },
  offlineCreatedAt: {
    type: Date,
    default: null,
  },
  customerId: {
    type: String,
    ref: 'Customer',
    default: null,
  },
  customerName: {
    type: String,
    default: 'Macmiil Toos ah (Walk-in)',
  },
  customerPhone: {
    type: String,
    default: '',
  },
  items: {
    type: Array,
    default: [],
  },
  subtotalBeforeDiscount: {
    type: Number,
    default: 0,
  },
  itemDiscountTotal: {
    type: Number,
    default: 0,
  },
  orderDiscount: {
    type: Number,
    default: 0,
  },
  discountAmount: {
    type: Number,
    default: 0,
  },
  totalAmount: {
    type: Number,
    default: 0,
  },
  amountPaid: {
    type: Number,
    default: 0,
  },
  debtAmount: {
    type: Number,
    default: 0,
  },
  paymentStatus: {
    type: String,
    default: 'paid',
  },
  paymentNote: {
    type: String,
    default: '',
  },
  createdBy: {
    type: String,
    ref: 'User',
    required: true,
  },
  createdByName: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

saleSchema.index({ qandalId: 1, createdAt: -1 });
saleSchema.index({ qandalId: 1, idempotencyKey: 1 });

module.exports = mongoose.models.Sale || mongoose.model('Sale', saleSchema);
