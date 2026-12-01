const express = require('express');
const router = express.Router();
const { getDashboardMetrics, getDetailedReport } = require('../controllers/reportController');
const {
  protect,
  requireQandalUser,
  requireModule,
} = require('../middleware/authMiddleware');

router.use(protect, requireQandalUser, requireModule('reports'));

router.get('/dashboard', getDashboardMetrics);
router.get('/detailed', getDetailedReport);
router.get('/breakdown', getDetailedReport);
router.get('/modules', getDetailedReport);
router.get('/module-summary', getDetailedReport);

module.exports = router;
