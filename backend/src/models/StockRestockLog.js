const mongoose = require('mongoose');

const stockRestockLogSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  qandalId: {
    type: String,
    ref: 'Qandal',
    required: true,
    index: true,
  },
  productId: {
    type: String,
    ref: 'Product',
    required: true,
    index: true,
  },
  productName: {
    type: String,
    required: true,
    trim: true,
  },
  category: {
    type: String,
    default: 'Guud',
  },
  type: {
    type: String,
    enum: ['initial', 'restock'],
    default: 'restock',
  },
  receivedQuantity: {
    type: Number,
    required: true,
  },
  purchaseUnit: {
    type: String,
    default: '',
  },
  quantityAdded: {
    type: Number,
    required: true,
  },
  stockUnit: {
    type: String,
    default: 'Xabbo',
  },
  unitCost: {
    type: Number,
    default: 0,
  },
  totalCost: {
    type: Number,
    default: 0,
  },
  previousStock: {
    type: Number,
    default: 0,
  },
  newStock: {
    type: Number,
    default: 0,
  },
  note: {
    type: String,
    default: '',
  },
  createdBy: {
    type: String,
    ref: 'User',
    default: null,
  },
  createdByName: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

stockRestockLogSchema.index({ qandalId: 1, productId: 1, createdAt: -1 });
stockRestockLogSchema.index({ qandalId: 1, createdAt: -1 });

module.exports = mongoose.models.StockRestockLog || mongoose.model('StockRestockLog', stockRestockLogSchema);
