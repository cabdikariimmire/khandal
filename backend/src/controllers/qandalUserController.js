const User = require('../models/User');

// @desc    Get all users of current Qandal
// @route   GET /api/qandal/users
// @access  Qandal Admin / Users module
const getQandalUsers = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const users = await User.find({ qandalId })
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

// @desc    Create staff/user for current Qandal
// @route   POST /api/qandal/users
// @access  Qandal Admin
const createQandalUser = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { fullName, username, password, phone, permissions, role } = req.body;

    if (!fullName || !username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan geli magaca, username-ka iyo password-ka.',
      });
    }

    const existingUser = await User.findOne({ username: username.toLowerCase().trim() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Username-kan qof kale ayaa horay u qaatay.',
      });
    }

    const newUser = await User.create({
      fullName: fullName.trim(),
      username: username.toLowerCase().trim(),
      password,
      role: role === 'qandal_admin' ? 'qandal_admin' : 'staff',
      qandalId,
      phone: phone || '',
      permissions: Array.isArray(permissions) ? permissions : ['sales_create', 'sales_view'],
      themeColor: req.qandal?.themeColor || 'blue',
      status: 'active',
    });

    return res.status(201).json({
      success: true,
      message: `Shaqaalaha '${newUser.fullName}' si guul leh ayaa loo diiwaangeliyey.`,
      data: {
        id: newUser._id,
        fullName: newUser.fullName,
        username: newUser.username,
        role: newUser.role,
        permissions: newUser.permissions,
        status: newUser.status,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update staff/user
// @route   PUT /api/qandal/users/:id
// @access  Qandal Admin
const updateQandalUser = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { fullName, phone, permissions, password } = req.body;

    const user = await User.findOne({ _id: req.params.id, qandalId });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Shaqaalahan lama helin.' });
    }

    if (fullName) user.fullName = fullName.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (permissions && Array.isArray(permissions)) user.permissions = permissions;
    if (password) user.password = password; // will be hashed by pre-save hook

    await user.save();

    return res.json({
      success: true,
      message: 'Xogta shaqaalaha waa la cusboonaysiiyey.',
      data: {
        id: user._id,
        fullName: user.fullName,
        username: user.username,
        role: user.role,
        permissions: user.permissions,
        status: user.status,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Toggle staff active/suspended
// @route   PATCH /api/qandal/users/:id/status
// @access  Qandal Admin
const toggleQandalUserStatus = async (req, res) => {
  try {
    const qandalId = req.user.qandalId;
    const { status } = req.body;

    if (!['active', 'suspended'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Xaalad aan sax ahayn.' });
    }

    const user = await User.findOne({ _id: req.params.id, qandalId });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Shaqaalahan lama helin.' });
    }

    if (req.user._id.toString() === user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Iskama xannibi kartid akoonkaaga.',
      });
    }

    user.status = status;
    await user.save();

    const actionText = status === 'active' ? 'dib loo hawlgeliyey' : 'la xannibay';
    return res.json({
      success: true,
      message: `Shaqaalaha '${user.fullName}' si guul leh ayaa loo ${actionText}.`,
      data: { id: user._id, status: user.status },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getQandalUsers,
  createQandalUser,
  updateQandalUser,
  toggleQandalUserStatus,
};
