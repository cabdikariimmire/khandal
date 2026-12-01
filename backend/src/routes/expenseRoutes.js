const express = require('express');
const router = express.Router();
const {
  getExpenses,
  createExpense,
  deleteExpense,
} = require('../controllers/expenseController');
const {
  protect,
  requireQandalUser,
  requireModule,
} = require('../middleware/authMiddleware');

router.use(protect, requireQandalUser, requireModule('expenses'));

router.get('/', getExpenses);
router.post('/', createExpense);
router.delete('/:id', deleteExpense);

module.exports = router;
