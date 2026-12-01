const jwt = require('jsonwebtoken');
const connectDB = require('../config/db');
const User = require('../models/User');
const Qandal = require('../models/Qandal');

const generateToken = (id) => {
  return jwt.sign(
    { id },
    process.env.JWT_SECRET || 'khandal_super_secure_jwt_secret_key_2026_dhismaha',
    { expiresIn: '30d' }
  );
};

// @desc    User Login
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Fadlan geli username-ka iyo password-ka.',
      });
    }

    let user = await User.findOne({ username: username.toLowerCase().trim() });
    if (!user && (await User.countDocuments({})) === 0) {
      await connectDB.seedDefaultDataIfEmpty();
      user = await User.findOne({ username: username.toLowerCase().trim() });
    }
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Username ama password khalad ah.',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Akoonkaaga waa la xannibay (Suspended). Fadlan la xiriir maamulka.',
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Username ama password khalad ah.',
      });
    }

    let qandalInfo = null;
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
          message: 'Qandalkaagu kuma jiro nidaamka.',
        });
      }

      if (qandal.status === 'suspended') {
        return res.status(403).json({
          success: false,
          message: 'Qandalkaaga waa la xannibay (Suspended). Fadlan la xiriir Super Admin-ka.',
        });
      }

      const effectiveTheme = qandal.themeColor || user.themeColor || 'blue';
      qandalInfo = {
        id: qandal._id,
        name: qandal.name,
        code: qandal.code,
        phone: qandal.phone || user.phone || '',
        address: qandal.address || '',
        status: qandal.status,
        themeColor: effectiveTheme,
        modules: qandal.modules,
      };
    }

    const token = generateToken(user._id);
    const resolvedUserTheme =
      user.role === 'superadmin'
        ? 'blue'
        : (qandalInfo && qandalInfo.themeColor) || user.themeColor || 'blue';

    return res.json({
      success: true,
      message: 'Waad ku guuleysatay inaad soo gasho.',
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        username: user.username,
        role: user.role,
        status: user.status,
        permissions: user.permissions,
        qandalId: user.qandalId,
        phone: user.phone || '',
        themeColor: resolvedUserTheme,
      },
      qandal: qandalInfo,
    });
  } catch (error) {
    console.error('[Login Error]:', error);
    return res.status(500).json({
      success: false,
      message: `Khalad ayaa ka dhacay server-ka (${error.code || error.message}).`,
    });
  }
};

// @desc    Get Current User Profile
// @route   GET /api/auth/me
// @access  Protected
const getMe = async (req, res) => {
  const userObj = req.user.toObject ? req.user.toObject() : { ...req.user };
  if (userObj.role === 'superadmin') {
    userObj.themeColor = 'blue';
  }
  return res.json({
    success: true,
    user: userObj,
    qandal: req.qandal || null,
  });
};

// @desc    Update User Profile & Settings (Color, Info, Password)
// @route   PUT /api/auth/profile
// @access  Protected
const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Isticmaalaha lama helin.',
      });
    }

    const { fullName, phone, address, themeColor, currentPassword, newPassword } = req.body;

    if (fullName && fullName.trim()) {
      user.fullName = fullName.trim();
    }
    if (phone !== undefined) {
      user.phone = phone.trim();
      if (user.role === 'qandal_admin' && user.qandalId) {
        await Qandal.findByIdAndUpdate(user.qandalId, { phone: phone.trim() });
      }
    }
    if (address !== undefined && user.role === 'qandal_admin' && user.qandalId) {
      await Qandal.findByIdAndUpdate(user.qandalId, { address: address.trim() });
    }
    if (themeColor && user.role !== 'superadmin') {
      user.themeColor = themeColor;
      if (user.role === 'qandal_admin' && user.qandalId) {
        await Qandal.findByIdAndUpdate(user.qandalId, { themeColor });
      }
    } else if (user.role === 'superadmin') {
      user.themeColor = 'blue';
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Fadlan geli password-kaaga hore si aad u bedesho.',
        });
      }
      const isMatch = await user.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({
          success: false,
          message: 'Password-ka hore waa khalad.',
        });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Password-ka cusub waa inuu ugu yaraan 6 xaraf noqdaa.',
        });
      }
      user.password = newPassword;
    }

    await user.save();

    let updatedQandal = null;
    if (user.qandalId) {
      const q = await Qandal.findById(user.qandalId);
      if (q) {
        updatedQandal = {
          id: q._id,
          name: q.name,
          code: q.code,
          phone: q.phone || user.phone || '',
          address: q.address || '',
          status: q.status,
          themeColor: q.themeColor || 'blue',
          modules: q.modules,
        };
      }
    }

    return res.json({
      success: true,
      message: 'Xogta akoonka iyo midabka si guul leh ayaa loo kaydiyey.',
      user: {
        id: user._id,
        fullName: user.fullName,
        username: user.username,
        role: user.role,
        status: user.status,
        permissions: user.permissions,
        qandalId: user.qandalId,
        phone: user.phone || '',
        themeColor: user.role === 'superadmin' ? 'blue' : user.themeColor || 'blue',
      },
      qandal: updatedQandal,
    });
  } catch (error) {
    console.error('[Update Profile Error]:', error);
    return res.status(500).json({
      success: false,
      message: 'Khalad ayaa ka dhacay cusbooneysiinta akoonka.',
    });
  }
};

module.exports = {
  loginUser,
  getMe,
  updateProfile,
};
