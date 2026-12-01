const express = require('express');
const router = express.Router();
const {
  getCustomers,
  createCustomer,
  getSuppliers,
  createSupplier,
} = require('../controllers/customerSupplierController');
const {
  protect,
  requireQandalUser,
} = require('../middleware/authMiddleware');

router.use(protect, requireQandalUser);

router.get('/customers', getCustomers);
router.post('/customers', createCustomer);

router.get('/suppliers', getSuppliers);
router.post('/suppliers', createSupplier);

module.exports = router;
