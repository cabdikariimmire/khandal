const express = require('express');
const router = express.Router();
const {
  getQandalUsers,
  createQandalUser,
  updateQandalUser,
  toggleQandalUserStatus,
} = require('../controllers/qandalUserController');
const {
  protect,
  requireQandalUser,
  requireQandalAdmin,
  requireModule,
} = require('../middleware/authMiddleware');

router.use(protect, requireQandalUser, requireQandalAdmin, requireModule('users'));

router.get('/', getQandalUsers);
router.post('/', createQandalUser);
router.put('/:id', updateQandalUser);
router.patch('/:id/status', toggleQandalUserStatus);

module.exports = router;
