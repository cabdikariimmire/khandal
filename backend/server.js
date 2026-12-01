const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const connectDB = require('./src/config/db');

dotenv.config({ path: path.join(__dirname, '.env') });

// Xiritaanka Database-ka (MongoDB)
connectDB();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Routes (support both /api/* and /* for cPanel Phusion Passenger /api mount)
app.use(['/api/auth', '/auth'], require('./src/routes/authRoutes'));
app.use(['/api/superadmin', '/superadmin'], require('./src/routes/superAdminRoutes'));
app.use(['/api/products', '/products'], require('./src/routes/productRoutes'));
app.use(['/api/sales', '/sales'], require('./src/routes/saleRoutes'));
app.use(['/api/debts', '/debts'], require('./src/routes/debtRoutes'));
app.use(['/api/partners', '/partners'], require('./src/routes/customerSupplierRoutes'));
app.use(['/api/expenses', '/expenses'], require('./src/routes/expenseRoutes'));
app.use(['/api/reports', '/reports'], require('./src/routes/reportRoutes'));
app.use(['/api/qandal-users', '/qandal-users'], require('./src/routes/qandalUserRoutes'));
app.use(['/api/website', '/website'], require('./src/routes/websiteOrderRoutes'));

// Health check
app.get(['/api/health', '/health'], (req, res) => {
  const connState = connectDB.getConnectionState();
  res.json({
    status: 'online',
    system: 'Khandal Multi-Tenant Construction ERP',
    database: 'MongoDB',
    dbName: connState.database,
    dbState: connState.connected ? 'connected' : 'disconnected',
    dbReadyState: connState.readyState,
    dbError: connState.lastError || null,
    timestamp: new Date().toISOString(),
  });
});

// Serve frontend static assets (bundled public/ first, fallback to ../frontend/dist)
const publicDir = path.join(__dirname, 'public');
const frontendDistDir = path.join(__dirname, '../frontend/dist');
const staticDir = fs.existsSync(path.join(publicDir, 'index.html'))
  ? publicDir
  : fs.existsSync(path.join(frontendDistDir, 'index.html'))
    ? frontendDistDir
    : null;

if (staticDir) {
  app.use(express.static(staticDir));

  // Express 5-compatible SPA fallback for non-/api GET requests
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path === '/api' || req.path.startsWith('/api/')) {
      return next();
    }
    return res.sendFile(path.join(staticDir, 'index.html'));
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('[Unhandled Error]:', err.stack);
  res.status(500).json({
    success: false,
    message: err.message || 'Khalad gudaha ah ayaa ka dhacay nidaamka.',
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`[Khandal API] Server-ku wuxuu si toos ah uga shaqaynayaa port: ${PORT}`);
});
