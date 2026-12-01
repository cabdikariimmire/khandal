const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  qandalId: {
    type: String,
    ref: 'Qandal',
    required: [true, 'qandalId waa waajib'],
    index: true,
  },
  name: {
    type: String,
    required: [true, 'Fadlan geli magaca alaabta'],
    trim: true,
  },
  sku: {
    type: String,
    default: '',
    trim: true,
  },
  category: {
    type: String,
    default: 'Guud',
    trim: true,
  },
  unit: {
    type: String,
    default: 'Xabbo',
  },
  productKind: {
    type: String,
    default: '',
  },
  behaviorMode: {
    type: String,
    default: '',
  },
  variantName: {
    type: String,
    default: '',
  },
  condition: {
    type: String,
    default: '',
  },
  shape: {
    type: String,
    default: '',
  },
  materialType: {
    type: String,
    default: '',
  },
  dimensions: {
    length: { type: Number, default: null },
    width: { type: Number, default: null },
    thickness: { type: Number, default: null },
    diameter: { type: Number, default: null },
    weight: { type: Number, default: null },
  },
  customAttributes: {
    type: Array,
    default: [],
  },
  offcutPolicy: {
    type: String,
    default: 'none',
  },
  stockTracking: {
    type: String,
    default: 'quantity',
  },
  pieceLength: {
    type: Number,
    default: null,
  },
  status: {
    type: String,
    default: 'active',
  },
  stockUnit: {
    type: String,
    default: '',
  },
  purchaseUnits: {
    type: Array,
    default: [],
  },
  saleUnits: {
    type: Array,
    default: [],
  },
  sellByAmount: {
    type: Boolean,
    default: false,
  },
  amountStep: {
    type: Number,
    default: 0.25,
  },
  costPrice: {
    type: Number,
    default: 0,
  },
  sellingPrice: {
    type: Number,
    default: 0,
  },
  stockQuantity: {
    type: Number,
    default: 0,
  },
  alertQuantity: {
    type: Number,
    default: 5,
  },
  description: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

productSchema.index({ qandalId: 1, name: 1 });

module.exports = mongoose.models.Product || mongoose.model('Product', productSchema);
