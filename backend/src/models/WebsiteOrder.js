const mongoose = require('mongoose');

const websiteOrderSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  orderNumber: {
    type: String,
    default: null,
  },
  qandalId: {
    type: String,
    ref: 'Qandal',
    required: true,
    index: true,
  },
  customerName: {
    type: String,
    required: true,
  },
  customerPhone: {
    type: String,
    required: true,
  },
  deliveryAddress: {
    type: String,
    default: '',
  },
  customerNote: {
    type: String,
    default: '',
  },
  items: {
    type: Array,
    default: [],
  },
  totalAmount: {
    type: Number,
    default: 0,
  },
  status: {
    type: String,
    default: 'pending',
  },
  paymentStatus: {
    type: String,
    default: 'debt',
  },
  amountPaid: {
    type: Number,
    default: 0,
  },
  saleId: {
    type: String,
    ref: 'Sale',
    default: null,
  },
  adminNote: {
    type: String,
    default: '',
  },
  processedBy: {
    type: String,
    ref: 'User',
    default: null,
  },
  processedByName: {
    type: String,
    default: '',
  },
  processedAt: {
    type: Date,
    default: null,
  },
  processingAt: {
    type: Date,
    default: null,
  },
  processingBy: {
    type: String,
    ref: 'User',
    default: null,
  },
}, {
  timestamps: true,
});

websiteOrderSchema.index({ qandalId: 1, status: 1 });

module.exports = mongoose.models.WebsiteOrder || mongoose.model('WebsiteOrder', websiteOrderSchema);
