const mongoose = require('mongoose');

const productCategorySchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  qandalId: {
    type: String,
    ref: 'Qandal',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: [true, 'Magaca category-ga waa waajib.'],
    trim: true,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  subtypes: {
    type: [String],
    default: [],
  },
  hasCondition: {
    type: Boolean,
    default: false,
  },
  conditions: {
    type: [String],
    default: [],
  },
  hasShape: {
    type: Boolean,
    default: false,
  },
  shapes: {
    type: [String],
    default: [],
  },
  hasLength: {
    type: Boolean,
    default: false,
  },
  lengths: {
    type: [String],
    default: [],
  },
}, {
  timestamps: true,
});

productCategorySchema.index({ qandalId: 1, name: 1 }, { unique: true });

module.exports = mongoose.models.ProductCategory || mongoose.model('ProductCategory', productCategorySchema);
