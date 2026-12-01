const mongoose = require('mongoose');

const productStockPieceSchema = new mongoose.Schema({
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
  pieceCode: {
    type: String,
    required: true,
    trim: true,
  },
  remainingLength: {
    type: Number,
    default: 0,
  },
  originalLength: {
    type: Number,
    default: 0,
  },
  sourcePieceId: {
    type: String,
    default: null,
  },
  stockUnit: {
    type: String,
    default: 'Meter',
  },
  status: {
    type: String,
    default: 'available',
  },
  cutHistory: {
    type: Array,
    default: [],
  },
  receivedAt: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
});

productStockPieceSchema.index({ qandalId: 1, pieceCode: 1 }, { unique: true });
productStockPieceSchema.index({ qandalId: 1, productId: 1, status: 1 });

module.exports = mongoose.models.ProductStockPiece || mongoose.model('ProductStockPiece', productStockPieceSchema);
