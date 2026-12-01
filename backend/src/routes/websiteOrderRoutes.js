const express = require('express');
const router = express.Router();
const {
  getPublicCatalog, createWebsiteOrder, listWebsiteOrders,
  getWebsiteOrder, approveWebsiteOrder, rejectWebsiteOrder,
  getPublicOrderStatus,
} = require('../controllers/websiteOrderController');
const { protect, requireQandalUser, requireModule, requireSalesWrite } = require('../middleware/authMiddleware');

// Public endpoints used by the PHP storefront. They expose only catalog-safe fields.
router.get('/catalog', getPublicCatalog);
router.post('/orders', createWebsiteOrder);
router.get('/orders/status/:reference', getPublicOrderStatus);

// Private endpoints used by the existing Khandal dashboard.
router.get('/orders', protect, requireQandalUser, requireModule('sales'), listWebsiteOrders);
router.get('/orders/:id', protect, requireQandalUser, requireModule('sales'), getWebsiteOrder);
router.post('/orders/:id/approve', protect, requireQandalUser, requireModule('sales'), requireSalesWrite, approveWebsiteOrder);
router.post('/orders/:id/reject', protect, requireQandalUser, requireModule('sales'), requireSalesWrite, rejectWebsiteOrder);

module.exports = router;

