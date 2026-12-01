const mongoose = require('mongoose');

let isConnecting = false;
let lastError = null;

const getConnectionState = () => ({
  connected: mongoose.connection.readyState === 1,
  readyState: mongoose.connection.readyState,
  database: mongoose.connection.name || 'khandal_db',
  lastError: lastError ? lastError.message : null,
});

const closeDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

const dropAllTables = async () => {
  if (mongoose.connection.readyState === 1) {
    const collections = await mongoose.connection.db.collections();
    for (const col of collections) {
      await col.deleteMany({});
    }
  }
};

const seedDefaultDataIfEmpty = async () => {
  const User = require('../models/User');
  const Qandal = require('../models/Qandal');
  const Product = require('../models/Product');

  const userCount = await User.countDocuments({});
  if (userCount > 0) return;

  await User.create({
    fullName: 'Super Admin Guud',
    username: 'admin',
    password: 'admin123',
    role: 'superadmin',
    status: 'active',
    phone: '+252 61 0000000',
  });

  const somturkeyQandal = await Qandal.create({
    name: 'Somturkey Qandal Dhismaha',
    code: 'somturkey',
    ownerName: 'Cumar Maxamuud',
    phone: '+252 61 5551234',
    address: 'Suuqa Bakaaraha, Muqdisho',
    status: 'active',
    themeColor: 'blue',
    modules: [
      'inventory',
      'sales',
      'debts',
      'customers',
      'suppliers',
      'expenses',
      'reports',
      'users',
    ],
  });

  await Qandal.create({
    name: 'Zahra Khandal Materials',
    code: 'zahrakhandal',
    ownerName: 'Zahra Cali',
    phone: '+252 61 7779876',
    address: 'Wadada KM4, Muqdisho',
    status: 'active',
    themeColor: 'emerald',
    modules: [
      'inventory',
      'sales',
      'debts',
      'customers',
      'suppliers',
      'expenses',
      'reports',
      'users',
    ],
  });

  await User.create({
    fullName: 'Cumar Maxamuud',
    username: 'somturkey',
    password: 'pass123',
    role: 'qandal_admin',
    qandalId: somturkeyQandal._id,
    phone: '+252 61 5551234',
    status: 'active',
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

  await User.create({
    fullName: 'Khadar Xasan',
    username: 'khadar',
    password: 'pass123',
    role: 'staff',
    qandalId: somturkeyQandal._id,
    phone: '+252 61 3334444',
    status: 'active',
    permissions: ['sales_create', 'sales_view', 'inventory_manage'],
  });

  await Product.insertMany([
    {
      qandalId: somturkeyQandal._id,
      name: 'Shamiito Toros 50kg (Standard)',
      category: 'Shamiito',
      unit: 'Kiish',
      costPrice: 7.2,
      sellingPrice: 8.5,
      stockQuantity: 450,
      alertQuantity: 50,
      description: 'Shamiitada dhismaha tayada sare leh',
    },
    {
      qandalId: somturkeyQandal._id,
      name: 'Biro Dhismaha 12mm (12m dherer)',
      category: 'Biraha',
      unit: 'Xabbo',
      costPrice: 9.0,
      sellingPrice: 11.0,
      stockQuantity: 180,
      alertQuantity: 30,
      description: 'Biro adag oo guryaha lagu qotamiyo',
    },
    {
      qandalId: somturkeyQandal._id,
      name: 'Rinjiga Cad Bannaanka 20L (Dulux)',
      category: 'Rinji',
      unit: 'Baaldi',
      costPrice: 38.0,
      sellingPrice: 46.0,
      stockQuantity: 18,
      alertQuantity: 20,
      description: 'Rinji cad oo u adkeysanaya qorraxda iyo biyaha',
    },
    {
      qandalId: somturkeyQandal._id,
      name: 'Tuubo Biyo PVC 1 Inch (6m)',
      category: 'Tuubooyin',
      unit: 'Xabbo',
      costPrice: 3.5,
      sellingPrice: 5.0,
      stockQuantity: 85,
      alertQuantity: 15,
      description: 'Tuubooyinka tuubisteenka iyo bulaacadaha',
    },
    {
      qandalId: somturkeyQandal._id,
      name: 'Musbaar Dhismaha 3 inch (50kg)',
      category: 'Qalab Guud',
      unit: 'Kartoon',
      costPrice: 42.0,
      sellingPrice: 50.0,
      stockQuantity: 25,
      alertQuantity: 10,
      description: 'Musbaar alwaaxda dhismaha',
    },
  ]);

  console.log('[MongoDB Auto-Seed] Default Super Admin (admin/admin123) iyo Qandals waa la abuuray.');
};

const connectDB = async (customDbUri, options = {}) => {
  if (mongoose.connection.readyState === 1) return;
  if (isConnecting) return;
  isConnecting = true;

  const mongoUri = (customDbUri && (customDbUri.startsWith('mongodb://') || customDbUri.startsWith('mongodb+srv://')))
    ? customDbUri
    : customDbUri
      ? `mongodb://127.0.0.1:27017/${customDbUri}`
      : (process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/khandal_db');

  try {
    await mongoose.connect(mongoUri);
    isConnecting = false;
    lastError = null;
    console.log(`[MongoDB] Waxaa si guul leh loogu xirmay: ${mongoose.connection.name || mongoUri}`);

    if (process.env.NODE_ENV !== 'test' && options.autoSeed !== false) {
      await seedDefaultDataIfEmpty();
    }
  } catch (error) {
    isConnecting = false;
    lastError = error;
    console.error(`[MongoDB Khalad]: ${error.message}`);
    console.error('[MongoDB Tilmaan]: Hubi in MongoDB uu ka shaqaynayo localhost:27017 ama MONGODB_URI ay sax tahay.');
    if (options.throwOnError) {
      throw error;
    }
    setTimeout(() => {
      if (mongoose.connection.readyState !== 1) {
        connectDB(customDbUri, options);
      }
    }, 10000);
  }
};

connectDB.getConnectionState = getConnectionState;
connectDB.dropAllTables = dropAllTables;
connectDB.closeDB = closeDB;
connectDB.seedDefaultDataIfEmpty = seedDefaultDataIfEmpty;

module.exports = connectDB;
