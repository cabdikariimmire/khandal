const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Qandal = require('../models/Qandal');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Fadlan soo gal nidaamka (Token lama helin).',
    });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'khandal_super_secure_jwt_secret_key_2026_dhismaha'
    );

    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Isticmaalaha lama helin ama akoonka waa la tirtiray.',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Akoonkaaga waa la xannibay (Suspended). Fadlan la xiriir maamulka.',
      });
    }

    if (user.role !== 'superadmin') {
      if (!user.qandalId) {
        return res.status(403).json({
          success: false,
          message: 'Akoonkan kuma xirna qandal ganacsi.',
        });
      }

      const qandal = await Qandal.findById(user.qandalId);
      if (!qandal) {
        return res.status(404).json({
          success: false,
          message: 'Qandalka laguugu xiray lama helin.',
        });
      }

      if (qandal.status === 'suspended') {
        return res.status(403).json({
          success: false,
          message: 'Qandalkaan waa la xannibay (Suspended). Fadlan la xiriir Super Admin-ka.',
        });
      }

      req.qandal = qandal;
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('[Auth Error]:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Token-kaaga ma shaqeynayo ama wuu dhacay. Fadlan dib u soo gal.',
    });
  }
};

const requireSuperAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'superadmin') {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Awoodda lagama maarmaanka ah: Super Admin oo keliya.',
  });
};

// Sharciga xasaasiga ah ee mashruuca: Super Admin-ku MA ARKI KARO xogta ganacsiga
const requireQandalUser = (req, res, next) => {
  if (req.user.role === 'superadmin') {
    return res.status(403).json({
      success: false,
      message: 'Super Admin-ku uma oggola inuu arko ama wax ka beddelo xogta ganacsi ee qandallada.',
    });
  }
  if (!req.qandal || !req.user.qandalId) {
    return res.status(403).json({
      success: false,
      message: 'Xogtan waxaa geli kara users-ka qandalka oo keliya.',
    });
  }
  next();
};

const requireQandalAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'qandal_admin') {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Awoodda looga baahan yahay: Qandal Admin oo keliya.',
  });
};

const requireModule = (moduleName) => {
  return (req, res, next) => {
    if (!req.qandal || !req.qandal.modules || !req.qandal.modules.includes(moduleName)) {
      return res.status(403).json({
        success: false,
        message: `Qeybta '${moduleName}' uma furna qandalkan. Super Admin-ka ayaa damiyey.`,
      });
    }

    // Awoodaha shaqaalaha (Staff permission enforcement)
    if (req.user && req.user.role === 'staff') {
      const perms = req.user.permissions || [];
      const hasPerm =
        perms.includes(moduleName) ||
        (moduleName === 'sales' && (perms.includes('sales_create') || perms.includes('sales_view'))) ||
        (moduleName === 'inventory' && perms.includes('inventory_manage')) ||
        (moduleName === 'debts' && perms.includes('debts_manage')) ||
        (moduleName === 'customers' && perms.includes('partners_manage')) ||
        (moduleName === 'expenses' && perms.includes('expenses_manage')) ||
        (moduleName === 'reports' && perms.includes('reports_view'));

      if (!hasPerm) {
        return res.status(403).json({
          success: false,
          message: `Ma lihid awood aad ku gasho qaybta '${moduleName}'. Fadlan la xiriir maamulahaaga.`,
        });
      }
    }

    next();
  };
};

// POS users need read-only access to the product catalog even when they do
// not have permission to manage inventory.
const requireProductReadAccess = (req, res, next) => {
  const modules = req.qandal?.modules || [];
  const permissions = req.user?.permissions || [];
  const isQandalAdmin = req.user?.role === 'qandal_admin';
  const canUseInventory = modules.includes('inventory') && (
    isQandalAdmin || permissions.includes('inventory') || permissions.includes('inventory_manage')
  );
  const canUseSales = modules.includes('sales') && (
    isQandalAdmin || permissions.includes('sales') || permissions.includes('sales_create') || permissions.includes('sales_view')
  );

  if (canUseInventory || canUseSales) {
    return next();
  }

  return res.status(403).json({
    success: false,
    message: 'Awood uma lihid inaad aragto alaabta qandalka.',
  });
};

// Website order approval/rejection changes sales, stock, and customer debt records.
// Read-only sales staff may view orders but cannot process them.
const requireSalesWrite = (req, res, next) => {
  if (req.user?.role === 'qandal_admin' || req.user?.role === 'superadmin') return next();
  const permissions = req.user?.permissions || [];
  if (permissions.includes('sales') || permissions.includes('sales_create')) return next();
  return res.status(403).json({
    success: false,
    message: 'Awood uma lihid inaad ansixiso ama diido website orders.',
  });
};

module.exports = {
  protect,
  requireSuperAdmin,
  requireQandalUser,
  requireQandalAdmin,
  requireModule,
  requireProductReadAccess,
  requireSalesWrite,
};
