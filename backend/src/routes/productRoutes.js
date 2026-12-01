const express = require('express');
const router = express.Router();
const {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  getStockPieces,
  getProductRestockHistory,
  getCategoriesAndUnits,
  updateCategoriesAndUnits,
  getProductCategories,
  createProductCategory,
  updateProductCategory,
  toggleProductCategory,
  bulkImportProducts,
} = require('../controllers/productController');
const {
  protect,
  requireQandalUser,
  requireModule,
  requireProductReadAccess,
} = require('../middleware/authMiddleware');

router.use(protect, requireQandalUser);

router.get('/meta/categories-and-units', requireModule('inventory'), getCategoriesAndUnits);
router.put('/meta/categories-and-units', requireModule('inventory'), updateCategoriesAndUnits);
router.get('/categories', requireModule('inventory'), getProductCategories);
router.post('/categories', requireModule('inventory'), createProductCategory);
router.put('/categories/:id', requireModule('inventory'), updateProductCategory);
router.patch('/categories/:id/status', requireModule('inventory'), toggleProductCategory);

router.get('/', requireProductReadAccess, getProducts);
router.post('/bulk-import', requireModule('inventory'), bulkImportProducts);
router.post('/', requireModule('inventory'), createProduct);
router.put('/:id', requireModule('inventory'), updateProduct);
router.delete('/:id', requireModule('inventory'), deleteProduct);
router.post('/:id/adjust-stock', requireModule('inventory'), adjustStock);
router.get('/:id/stock-pieces', requireModule('inventory'), getStockPieces);
router.get('/:id/restock-history', requireProductReadAccess, getProductRestockHistory);

module.exports = router;
