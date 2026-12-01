const mongoose = require('mongoose');

const qandalSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  name: {
    type: String,
    required: [true, 'Fadlan geli magaca qandalka'],
    trim: true,
  },
  code: {
    type: String,
    required: [true, 'Fadlan geli code/slug qandalka'],
    unique: true,
    trim: true,
    lowercase: true,
  },
  ownerName: {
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
  status: {
    type: String,
    default: 'active',
    trim: true,
  },
  themeColor: {
    type: String,
    default: 'blue',
  },
  modules: {
    type: [String],
    default: [
      'inventory',
      'sales',
      'debts',
      'customers',
      'suppliers',
      'expenses',
      'reports',
      'users',
    ],
  },
  categories: {
    type: [String],
    default: [
      'Metals and Metal Hardware',
      'Timber and Wood',
      'Roofing Sheets (Jiingado)',
      'Pipes and Plumbing Accessories',
      'Cement and Construction Powders',
      'Paint and Finishing Materials',
      'General Construction Materials',
      'Other Materials',
    ],
  },
  units: {
    type: [String],
    default: ['Kiish', 'Xabbo', 'Baaldi', 'Mitir', 'Kartoon', 'Kg', 'Litar'],
  },
}, {
  timestamps: true,
});

module.exports = mongoose.models.Qandal || mongoose.model('Qandal', qandalSchema);
