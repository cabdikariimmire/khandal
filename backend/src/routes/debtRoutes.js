const express = require('express');
const router = express.Router();
const {
  getDebts,
  createDebt,
  recordDebtPayment,
  getDebtSummary,
  updateDebtDueDate,
} = require('../controllers/debtController');
const {
  protect,
  requireQandalUser,
  requireModule,
} = require('../middleware/authMiddleware');

router.use(protect, requireQandalUser, requireModule('debts'));

router.get('/', getDebts);
router.get('/summary', getDebtSummary);
router.post('/', createDebt);
router.post('/:id/pay', recordDebtPayment);
router.patch('/:id/due-date', updateDebtDueDate);

module.exports = router;
