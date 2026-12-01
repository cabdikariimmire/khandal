const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  fullName: {
    type: String,
    required: [true, 'Fadlan geli magaca oo buuxa'],
    trim: true,
  },
  username: {
    type: String,
    required: [true, 'Fadlan geli username'],
    unique: true,
    trim: true,
    lowercase: true,
  },
  password: {
    type: String,
    required: [true, 'Fadlan geli password-ka'],
    minlength: 6,
  },
  role: {
    type: String,
    default: 'staff',
    trim: true,
  },
  qandalId: {
    type: String,
    ref: 'Qandal',
    default: null,
  },
  status: {
    type: String,
    default: 'active',
    trim: true,
  },
  phone: {
    type: String,
    default: '',
    trim: true,
  },
  permissions: {
    type: [String],
    default: [],
  },
  themeColor: {
    type: String,
    default: 'blue',
  },
}, {
  timestamps: true,
});

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  if (typeof this.password === 'string' && /^\$2[aby]\$\d{2}\$/.test(this.password)) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
