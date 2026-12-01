const express = require('express');
const router = express.Router();
const {
  getAllQandals,
  createQandal,
  updateQandal,
  toggleQandalStatus,
  updateQandalModules,
  resetQandalAdminPassword,
  exportQandalDatabase,
  deleteQandal,
  getAllUsers,
  createUserBySuperAdmin,
  toggleUserStatus,
  getAuditLogs,
} = require('../controllers/superAdminController');
const { protect, requireSuperAdmin } = require('../middleware/authMiddleware');

router.use(protect, requireSuperAdmin);

router.get('/qandals', getAllQandals);
router.post('/qandals', createQandal);
router.put('/qandals/:id', updateQandal);
router.patch('/qandals/:id/status', toggleQandalStatus);
router.patch('/qandals/:id/modules', updateQandalModules);
router.patch('/qandals/:id/admin-password', resetQandalAdminPassword);
router.get('/qandals/:id/export', exportQandalDatabase);
router.delete('/qandals/:id', deleteQandal);

router.get('/users', getAllUsers);
router.post('/users', createUserBySuperAdmin);
router.patch('/users/:id/status', toggleUserStatus);

router.get('/audit-logs', getAuditLogs);

module.exports = router;
