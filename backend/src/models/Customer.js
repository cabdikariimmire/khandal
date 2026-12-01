const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  qandalId: {
    type: String,
    ref: 'Qandal',
    required: true,
    index: true,
  },
  name: {
    type: String,
    required: [true, 'Fadlan geli magaca macmiilka'],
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
  currentDebt: {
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

customerSchema.index({ qandalId: 1, phone: 1 });

module.exports = mongoose.models.Customer || mongoose.model('Customer', customerSchema);
