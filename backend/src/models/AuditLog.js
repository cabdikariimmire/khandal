const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  _id: { type: String, default: () => new mongoose.Types.ObjectId().toString() },
  action: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  actionType: {
    type: String,
    default: 'update',
  },
  targetType: {
    type: String,
    default: 'General',
  },
  targetName: {
    type: String,
    default: '',
  },
  performedBy: {
    type: String,
    default: 'Super Admin',
  },
  ipAddress: {
    type: String,
    default: '127.0.0.1',
  },
  severity: {
    type: String,
    default: 'info',
  },
}, {
  timestamps: true,
});

auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
