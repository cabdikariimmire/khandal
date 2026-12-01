const dotenv = require('dotenv');
const connectDB = require('./config/db');
const Qandal = require('./models/Qandal');
const User = require('./models/User');
const Product = require('./models/Product');
const Customer = require('./models/Customer');
const Supplier = require('./models/Supplier');
const Sale = require('./models/Sale');
const Debt = require('./models/Debt');

dotenv.config({ path: __dirname + '/../.env' });

const seedDatabase = async () => {
  try {
    await connectDB(undefined, { autoSeed: false, throwOnError: true });
    console.log('[Seed] Waxaa lagu xirmay MongoDB...');

    // Clear existing data
    await connectDB.dropAllTables();
    console.log('[Seed] Xogtii hore waa la nadiifiyey.');

    // 1. Create Super Admin
    await User.create({
      fullName: 'Super Admin Guud',
      username: 'admin',
      password: 'admin123',
      role: 'superadmin',
      status: 'active',
      phone: '+252 61 0000000',
    });
    console.log('[Seed] Super Admin la sameeyey: admin / admin123');

    // 2. Create Sample Qandal 1: Somturkey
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

    // 3. Create Sample Qandal 2: Zahrakhandal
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

    // 4. Create Somturkey Admin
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

    // 5. Create Somturkey Staff (Iibiye)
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

    // 6. Create Construction Products for Somturkey
    const productsData = [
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
        alertQuantity: 20, // Low stock trigger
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
    ];

    await Product.insertMany(productsData);

    console.log('[Seed] Xogta bilowga ah ee nadiifka ah si guul leh ayaa loo geliyey MongoDB!');
    await connectDB.closeDB();
    process.exit(0);
  } catch (error) {
    console.error('[Seed Khalad]:', error);
    await connectDB.closeDB().catch(() => {});
    process.exit(1);
  }
};

seedDatabase();
