const Qandal = require('../models/Qandal');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');

// Helper for platform audit logging
const logAuditAction = async ({
  action,
  actionType = 'update',
  description,
  targetType = 'General',
  targetName = '',
  performedBy = 'Super Admin Guud',
  severity = 'info',
  ipAddress = '127.0.0.1',
}) => {
  try {
    await AuditLog.create({
      action,
      actionType,
      description,
      targetType,
      targetName,
      performedBy,
      severity,
      ipAddress,
    });
  } catch (err) {
    console.error('[AuditLog Error]:', err.message);
  }
};

// @desc    Get all Qandals (Only management metadata, NO BUSINESS SALES/FINANCIAL DATA)
// @route   GET /api/superadmin/qandals
// @access  Super Admin only
const getAllQandals = async (req, res) => {
  try {
    const qandals = await Qandal.find().sort({ createdAt: -1 });

    // Hel xogta Admin-ka kowaad ee qandal kasta
    const qandalsWithAdmin = await Promise.all(
      qandals.map(async (q) => {
        const adminUser = await User.findOne({
          qandalId: q._id,
          role: 'qandal_admin',
        }).select('fullName username phone status');

        const userCount = await User.countDocuments({ qandalId: q._id });

        return {
          ...q.toObject(),
          admin: adminUser,
          totalUsers: userCount,
        };
      })
    );

    return res.json({
      success: true,
      data: qandalsWithAdmin,
    });
  } catch (error) {
    console.error('[getAllQandals Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create new Qandal + Primary Admin Account
// @route   POST /api/superadmin/qandals
// @access  Super Admin only
const createQandal = async (req, res) => {
  try {
    const {
      name,
      code,
      ownerName,
      phone,
      address,
      modules,
      status,
      themeColor,
      adminFullName,
      adminUsername,
      adminPassword,
    } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan geli magaca iyo koodhka qandalka.',
      });
    }

    if (!adminFullName || !adminUsername || !adminPassword) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan geli magaca, username-ka iyo password-ka Admin-ka koowaad.',
      });
    }

    // Check duplicate Qandal code or name
    const existingQandal = await Qandal.findOne({
      $or: [{ code: code.toLowerCase().trim() }, { name: name.trim() }],
    });
    if (existingQandal) {
      return res.status(400).json({
        success: false,
        message: 'Qandal leh magacan ama koodhkan ayaa hore u jiray.',
      });
    }

    // Check duplicate username
    const existingUser = await User.findOne({
      username: adminUsername.toLowerCase().trim(),
    });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Username-kan qof kale ayaa hore u qaatay.',
      });
    }

    // Default modules if not passed
    const defaultModules = modules && modules.length > 0 ? modules : [
      'inventory',
      'sales',
      'debts',
      'customers',
      'suppliers',
      'expenses',
      'reports',
      'users',
    ];

    const selectedTheme = themeColor || 'blue';

    // 1. Create Qandal
    const qandal = await Qandal.create({
      name: name.trim(),
      code: code.toLowerCase().trim(),
      ownerName: ownerName || adminFullName,
      phone: phone || '',
      address: address || '',
      status: status || 'active',
      themeColor: selectedTheme,
      modules: defaultModules,
    });

    // 2. Create Initial Qandal Admin
    const adminUser = await User.create({
      fullName: adminFullName.trim(),
      username: adminUsername.toLowerCase().trim(),
      password: adminPassword,
      role: 'qandal_admin',
      qandalId: qandal._id,
      phone: phone || '',
      status: 'active',
      themeColor: selectedTheme,
      permissions: [
        'inventory_manage',
        'sales_create',
        'sales_view',
        'debts_manage',
        'customers_manage',
        'suppliers_manage',
        'expenses_manage',
        'reports_view',
        'users_manage',
      ],
    });

    await logAuditAction({
      action: 'CREATE_QANDAL',
      actionType: 'create',
      description: `Qandal cusub '${qandal.name}' (${qandal.code}) iyo akoonkii admin-ka '${adminUser.fullName}' ayaa la abuuray.`,
      targetType: 'Qandal',
      targetName: qandal.name,
      performedBy: req.user ? req.user.fullName : 'Super Admin Guud',
      severity: 'success',
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.status(201).json({
      success: true,
      message: `Qandalka '${qandal.name}' iyo akoonkii Admin-ka si guul leh ayaa loo abuuray.`,
      data: {
        qandal,
        admin: {
          id: adminUser._id,
          fullName: adminUser.fullName,
          username: adminUser.username,
        },
      },
    });
  } catch (error) {
    console.error('[createQandal Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update Qandal Basic Information
// @route   PUT /api/superadmin/qandals/:id
// @access  Super Admin only
const updateQandal = async (req, res) => {
  try {
    const { name, ownerName, phone, address, themeColor } = req.body;
    const qandal = await Qandal.findById(req.params.id);

    if (!qandal) {
      return res.status(404).json({ success: false, message: 'Qandalka lama helin.' });
    }

    if (name) qandal.name = name.trim();
    if (ownerName !== undefined) qandal.ownerName = ownerName.trim();
    if (phone !== undefined) qandal.phone = phone.trim();
    if (address !== undefined) qandal.address = address.trim();
    if (themeColor) {
      qandal.themeColor = themeColor;
      await User.updateMany(
        { qandalId: qandal._id, role: 'qandal_admin' },
        { themeColor: themeColor }
      );
    }

    await qandal.save();

    await logAuditAction({
      action: 'UPDATE_QANDAL',
      actionType: 'update',
      description: `Macluumaadka qandalka '${qandal.name}' ayaa la cusboonaysiiyey (theme: ${qandal.themeColor || 'default'}).`,
      targetType: 'Qandal',
      targetName: qandal.name,
      performedBy: req.user ? req.user.fullName : 'Super Admin Guud',
      severity: 'info',
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.json({
      success: true,
      message: 'Xogta qandalka si guul leh ayaa loo cusboonaysiiyey.',
      data: qandal,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Suspend or Activate Qandal
// @route   PATCH /api/superadmin/qandals/:id/status
// @access  Super Admin only
const toggleQandalStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Xaaladdu waa inay noqotaa 'active' ama 'suspended'.",
      });
    }

    const qandal = await Qandal.findById(req.params.id);
    if (!qandal) {
      return res.status(404).json({ success: false, message: 'Qandalka lama helin.' });
    }

    qandal.status = status;
    await qandal.save();

    const actionText = status === 'active' ? 'dib loo hawlgeliyey' : 'la xannibay';

    await logAuditAction({
      action: 'TOGGLE_QANDAL_STATUS',
      actionType: 'status',
      description: `Qandalka '${qandal.name}' waxaa laga dhigay xaalad '${status}' (${actionText}).`,
      targetType: 'Qandal',
      targetName: qandal.name,
      performedBy: req.user ? req.user.fullName : 'Super Admin Guud',
      severity: status === 'active' ? 'success' : 'warning',
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.json({
      success: true,
      message: `Qandalka '${qandal.name}' si guul leh ayaa loo ${actionText}.`,
      data: qandal,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update Qandal Enabled Modules
// @route   PATCH /api/superadmin/qandals/:id/modules
// @access  Super Admin only
const updateQandalModules = async (req, res) => {
  try {
    const { modules } = req.body;
    if (!Array.isArray(modules)) {
      return res.status(400).json({
        success: false,
        message: 'Modules-ku waa inay noqdaan array.',
      });
    }

    const qandal = await Qandal.findById(req.params.id);
    if (!qandal) {
      return res.status(404).json({ success: false, message: 'Qandalka lama helin.' });
    }

    qandal.modules = modules;
    await qandal.save();

    await logAuditAction({
      action: 'UPDATE_MODULES',
      actionType: 'update',
      description: `Modules-ka qandalka '${qandal.name}' ayaa la cusboonaysiiyey (${modules.length} modules firfircoon).`,
      targetType: 'Qandal',
      targetName: qandal.name,
      performedBy: req.user ? req.user.fullName : 'Super Admin Guud',
      severity: 'info',
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.json({
      success: true,
      message: `Modules-ka qandalka '${qandal.name}' waa la cusboonaysiiyey.`,
      data: qandal,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Reset the Qandal Admin password
// @route   PATCH /api/superadmin/qandals/:id/admin-password
// @access  Super Admin only
const resetQandalAdminPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password-ka cusub waa inuu ugu yaraan 6 xaraf noqdaa.',
      });
    }

    const qandal = await Qandal.findById(req.params.id);
    if (!qandal) {
      return res.status(404).json({ success: false, message: 'Qandalka lama helin.' });
    }

    const adminUser = await User.findOne({ qandalId: qandal._id, role: 'qandal_admin' }).sort({ createdAt: 1 });
    if (!adminUser) {
      return res.status(404).json({
        success: false,
        message: 'Qandalkaan ma laha Qandal Admin account ah.',
      });
    }

    adminUser.password = String(newPassword);
    await adminUser.save();

    await logAuditAction({
      action: 'RESET_QANDAL_ADMIN_PASSWORD',
      actionType: 'security',
      description: `Password-ka admin-ka qandalka '${qandal.name}' ayaa dib loo dejiyey.`,
      targetType: 'User',
      targetName: adminUser.fullName,
      performedBy: req.user ? req.user.fullName : 'Super Admin Guud',
      severity: 'warning',
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.json({
      success: true,
      message: `Password-ka admin-ka '${qandal.name}' si guul leh ayaa loo beddelay.`,
      data: { username: adminUser.username, fullName: adminUser.fullName },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all users for Super Admin
// @route   GET /api/superadmin/users
// @access  Super Admin only
const getAllUsers = async (req, res) => {
  try {
    const users = await User.find()
      .populate('qandalId', 'name code status')
      .select('-password')
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: users,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create user by Super Admin
// @route   POST /api/superadmin/users
// @access  Super Admin only
const createUserBySuperAdmin = async (req, res) => {
  try {
    const { fullName, username, password, role, qandalId, phone, permissions } = req.body;

    if (!fullName || !username || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan buuxi dhammaan macluumaadka muhiimka ah.',
      });
    }

    if (role !== 'superadmin' && !qandalId) {
      return res.status(400).json({
        success: false,
        message: 'User-ka aan Super Admin ahayn waa in lagu xiraa qandal.',
      });
    }

    const existingUser = await User.findOne({ username: username.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Username-kan waa la isticmaalay hore.',
      });
    }

    const assignedQandal = role !== 'superadmin' ? await Qandal.findById(qandalId) : null;

    const user = await User.create({
      fullName: fullName.trim(),
      username: username.toLowerCase().trim(),
      password,
      role,
      qandalId: role === 'superadmin' ? null : qandalId,
      phone: phone || '',
      permissions: permissions || [],
      themeColor: role === 'superadmin' ? 'blue' : assignedQandal?.themeColor || 'blue',
      status: 'active',
    });

    await logAuditAction({
      action: 'CREATE_USER',
      actionType: 'create',
      description: `Isticmaale cusub '${user.fullName}' (@${user.username}) oo door '${user.role}' leh ayaa la abuuray.`,
      targetType: 'User',
      targetName: user.fullName,
      performedBy: req.user ? req.user.fullName : 'Super Admin Guud',
      severity: 'success',
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.status(201).json({
      success: true,
      message: 'User cusub si guul leh ayaa loo abuuray.',
      data: {
        id: user._id,
        fullName: user.fullName,
        username: user.username,
        role: user.role,
        qandalId: user.qandalId,
        status: user.status,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Suspend or Activate user
// @route   PATCH /api/superadmin/users/:id/status
// @access  Super Admin only
const toggleUserStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Xaaladdu waa inay noqotaa 'active' ama 'suspended'.",
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User-ka lama helin.' });
    }

    if (user.role === 'superadmin' && req.user._id.toString() === user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Iskama xannibi kartid akoonkaaga Super Admin.',
      });
    }

    user.status = status;
    await user.save();

    const actionText = status === 'active' ? 'dib loo hawlgeliyey' : 'la xannibay';

    await logAuditAction({
      action: 'TOGGLE_USER_STATUS',
      actionType: 'status',
      description: `User-ka '${user.fullName}' (@${user.username}) waxaa laga dhigay '${status}' (${actionText}).`,
      targetType: 'User',
      targetName: user.fullName,
      performedBy: req.user ? req.user.fullName : 'Super Admin Guud',
      severity: status === 'active' ? 'success' : 'warning',
      ipAddress: req.ip || '127.0.0.1',
    });

    return res.json({
      success: true,
      message: `User-ka '${user.fullName}' si guul leh ayaa loo ${actionText}.`,
      data: {
        id: user._id,
        status: user.status,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get platform audit logs
// @route   GET /api/superadmin/audit-logs
// @access  Super Admin only
const getAuditLogs = async (req, res) => {
  try {
    let logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);

    // If no logs exist yet, seed initial events based on current platform data
    if (logs.length === 0) {
      const qandals = await Qandal.find().sort({ createdAt: -1 });
      const users = await User.find().sort({ createdAt: -1 });

      const initialLogs = [];

      qandals.forEach((q) => {
        initialLogs.push({
          action: 'CREATE_QANDAL',
          actionType: 'create',
          description: `Qandalka '${q.name}' (${q.code}) ayaa la diiwaangeliyey laguna daray platform-ka.`,
          targetType: 'Qandal',
          targetName: q.name,
          performedBy: 'Super Admin Guud',
          severity: 'success',
          createdAt: q.createdAt || new Date(),
        });
      });

      users.forEach((u) => {
        initialLogs.push({
          action: 'CREATE_USER',
          actionType: 'create',
          description: `Isticmaalaha '${u.fullName}' (@${u.username}) oo door '${u.role}' leh ayaa la abuuray.`,
          targetType: 'User',
          targetName: u.fullName,
          performedBy: 'Super Admin Guud',
          severity: 'info',
          createdAt: u.createdAt || new Date(),
        });
      });

      initialLogs.push({
        action: 'SYSTEM_BOOT',
        actionType: 'security',
        description: 'Qandal ERP Multitenant Core System si guul leh ayaa loo kiciyey laguna bilaabay deegaanka shaqada.',
        targetType: 'System',
        targetName: 'Qandal Cloud',
        performedBy: 'System Core',
        severity: 'info',
        createdAt: new Date(Date.now() - 3600000 * 24),
      });

      if (initialLogs.length > 0) {
        await AuditLog.insertMany(initialLogs);
        logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
      }
    }

    return res.json({
      success: true,
      data: logs,
    });
  } catch (error) {
    console.error('[getAuditLogs Error]:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getAllQandals,
  createQandal,
  updateQandal,
  toggleQandalStatus,
  updateQandalModules,
  resetQandalAdminPassword,
  getAllUsers,
  createUserBySuperAdmin,
  toggleUserStatus,
  getAuditLogs,
};
