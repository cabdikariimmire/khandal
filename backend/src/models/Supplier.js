const mongoose = require('mongoose');

const supplierSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  qandalId: {
    type: String,
    ref: 'Qandal',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: [true, 'Fadlan geli magaca alaab-qeybiyaha'],
    trim: true,
  },
  companyName: {
    type: String,
    default: '',
    trim: true,
  },
  phone: {
    type: String,
    default: '',
    trim: true,
  },
  address: {
    type: String,
    default: '',
    trim: true,
  },
  currentPayable: {
    type: Number,
    default: 0,
  },
  notes: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

supplierSchema.index({ qandalId: 1, name: 1 });

module.exports = mongoose.models.Supplier || mongoose.model('Supplier', supplierSchema);
