const express = require('express');
const router = express.Router();
const {
  getSales,
  getSaleById,
  createSale,
  syncOfflineSalesBatch,
  approvePendingSale,
  cancelPendingSale,
  cancelSale,
  voidSale,
} = require('../controllers/saleController');
const {
  protect,
  requireQandalUser,
  requireModule,
} = require('../middleware/authMiddleware');

router.use(protect, requireQandalUser, requireModule('sales'));

router.get('/', getSales);
router.post('/sync-batch', syncOfflineSalesBatch);
router.get('/:id', getSaleById);
router.post('/', createSale);
router.patch('/:id/approve', approvePendingSale);
router.post('/:id/approve', approvePendingSale);
router.patch('/:id/cancel', cancelSale || cancelPendingSale);
router.post('/:id/cancel', cancelSale || cancelPendingSale);
router.patch('/:id/void', voidSale || cancelSale);
router.post('/:id/void', voidSale || cancelSale);

module.exports = router;
