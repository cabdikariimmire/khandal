const path = require('path');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');
const mongoose = require('mongoose');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env') });

const TABLE_MODEL_MAP = [
  { table: 'qandals', modelName: 'Qandal', model: require('../models/Qandal') },
  { table: 'users', modelName: 'User', model: require('../models/User') },
  { table: 'product_categories', modelName: 'ProductCategory', model: require('../models/ProductCategory') },
  { table: 'products', modelName: 'Product', model: require('../models/Product') },
  { table: 'product_stock_pieces', modelName: 'ProductStockPiece', model: require('../models/ProductStockPiece') },
  { table: 'customers', modelName: 'Customer', model: require('../models/Customer') },
  { table: 'suppliers', modelName: 'Supplier', model: require('../models/Supplier') },
  { table: 'sales', modelName: 'Sale', model: require('../models/Sale') },
  { table: 'debts', modelName: 'Debt', model: require('../models/Debt') },
  { table: 'expenses', modelName: 'Expense', model: require('../models/Expense') },
  { table: 'website_orders', modelName: 'WebsiteOrder', model: require('../models/WebsiteOrder') },
  { table: 'audit_logs', modelName: 'AuditLog', model: require('../models/AuditLog') },
];

const reviveDates = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(reviveDates);
  const out = {};
  for (const [key, val] of Object.entries(obj)) {
    if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(val)) {
      const parsed = new Date(val);
      out[key] = !Number.isNaN(parsed.getTime()) ? parsed : val;
    } else if (typeof val === 'object' && val !== null) {
      out[key] = reviveDates(val);
    } else {
      out[key] = val;
    }
  }
  return out;
};

async function runMigration() {
  console.log('=====================================================');
  console.log('🔄 BILAABIDDA SOO WAREEJINTA XOGTA: MySQL -> MongoDB');
  console.log('=====================================================');

  const mysqlConfig = {
    host: process.env.MYSQL_HOST || 'localhost',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'khangxld_khandal',
  };

  const mongoUri = process.env.MONGODB_URI
    || process.env.MONGO_URI
    || 'mongodb://127.0.0.1:27017/khandal_db';

  console.log(`📡 Isku xirka MySQL: ${mysqlConfig.user}@${mysqlConfig.host}:${mysqlConfig.port}/${mysqlConfig.database}`);
  console.log(`🍃 Isku xirka MongoDB: ${mongoUri}`);

  let mysqlConn = null;
  try {
    mysqlConn = await mysql.createConnection(mysqlConfig);
    console.log('✅ Waxaa si guul leh loogu xirmay MySQL');
  } catch (err) {
    console.error(`❌ Khalad ku yimid isku xirka MySQL: ${err.message}`);
    console.error('💡 Tilmaan: Haddii aad xogta ka soo qaadayso Namecheap/Remote cPanel, hubi in Remote MySQL uu IP-gaaga oggol yahay.');
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri);
    console.log('✅ Waxaa si guul leh loogu xirmay MongoDB');
  } catch (err) {
    console.error(`❌ Khalad ku yimid isku xirka MongoDB: ${err.message}`);
    await mysqlConn.end();
    process.exit(1);
  }

  const results = [];

  for (const item of TABLE_MODEL_MAP) {
    try {
      const [rows] = await mysqlConn.query(`SELECT _id, doc, createdAt, updatedAt FROM ${item.table}`);
      console.log(`\n📦 Waxaa laga helay miiska '${item.table}': ${rows.length} diiwaan`);

      let importedCount = 0;
      for (const row of rows) {
        let parsed = {};
        if (row.doc) {
          try {
            parsed = JSON.parse(row.doc);
          } catch {
            parsed = {};
          }
        }
        parsed = reviveDates(parsed);
        parsed._id = String(row._id || parsed._id);
        if (row.createdAt && !parsed.createdAt) parsed.createdAt = new Date(row.createdAt);
        if (row.updatedAt && !parsed.updatedAt) parsed.updatedAt = new Date(row.updatedAt);

        // Upsert to MongoDB preserving _id and original timestamps
        await item.model.collection.updateOne(
          { _id: parsed._id },
          { $set: parsed },
          { upsert: true }
        );
        importedCount += 1;
      }

      results.push({
        Table: item.table,
        Model: item.modelName,
        Records: importedCount,
        Status: 'Success ✅',
      });
      console.log(`   -> ${importedCount} diiwaan ayaa lagu shubay MongoDB collection '${item.model.collection.collectionName}'`);
    } catch (err) {
      console.warn(`⚠️ Digniin miiska '${item.table}': ${err.message}`);
      results.push({
        Table: item.table,
        Model: item.modelName,
        Records: 0,
        Status: `Skipped (${err.message}) ⚠️`,
      });
    }
  }

  console.log('\n=====================================================');
  console.log('📊 NATIIJADA GUUD EE SOO WAREEJINTA:');
  console.log('=====================================================');
  console.table(results);

  await mysqlConn.end();
  await mongoose.disconnect();
  console.log('🎉 Hawshii soo wareejinta xogta si nabad ah ayay ku dhammaatay!\n');
}

if (require.main === module) {
  runMigration().catch((err) => {
    console.error('Fatal error during migration:', err);
    process.exit(1);
  });
}

module.exports = runMigration;
