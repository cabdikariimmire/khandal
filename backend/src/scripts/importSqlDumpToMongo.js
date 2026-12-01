const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../../.env') });

const TABLE_MODEL_MAP = {
  qandals: require('../models/Qandal'),
  users: require('../models/User'),
  product_categories: require('../models/ProductCategory'),
  products: require('../models/Product'),
  product_stock_pieces: require('../models/ProductStockPiece'),
  customers: require('../models/Customer'),
  suppliers: require('../models/Supplier'),
  sales: require('../models/Sale'),
  debts: require('../models/Debt'),
  expenses: require('../models/Expense'),
  website_orders: require('../models/WebsiteOrder'),
  audit_logs: require('../models/AuditLog'),
};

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

/**
 * Parses MySQL VALUES tuples from a SQL dump string.
 * Returns an array of row arrays, where each element is a JS string, number, or null.
 */
function parseSqlValuesBlock(valuesStr) {
  const rows = [];
  let i = 0;
  const len = valuesStr.length;

  const skipWhitespace = () => {
    while (i < len && /\s/.test(valuesStr[i])) i += 1;
  };

  while (i < len) {
    skipWhitespace();
    if (valuesStr[i] === ',') {
      i += 1;
      skipWhitespace();
    }
    if (valuesStr[i] === ';') break;
    if (valuesStr[i] !== '(') {
      i += 1;
      continue;
    }
    i += 1; // skip '('

    const row = [];
    while (i < len) {
      skipWhitespace();
      const ch = valuesStr[i];
      if (ch === ')') {
        i += 1;
        break;
      }
      if (ch === ',') {
        i += 1;
        continue;
      }
      if (ch === '\'') {
        // Parse SQL single-quoted string with MySQL backslash escapes & '' escapes
        i += 1;
        let str = '';
        while (i < len) {
          const c = valuesStr[i];
          if (c === '\\') {
            const next = valuesStr[i + 1];
            if (next === 'n') str += '\n';
            else if (next === 'r') str += '\r';
            else if (next === 't') str += '\t';
            else if (next === '0') str += '\0';
            else if (next !== undefined) str += next;
            i += 2;
          } else if (c === '\'') {
            if (valuesStr[i + 1] === '\'') {
              str += '\'';
              i += 2;
            } else {
              i += 1;
              break;
            }
          } else {
            str += c;
            i += 1;
          }
        }
        row.push(str);
      } else {
        // Unquoted token (number or NULL)
        let token = '';
        while (i < len && valuesStr[i] !== ',' && valuesStr[i] !== ')') {
          token += valuesStr[i];
          i += 1;
        }
        token = token.trim();
        if (token.toUpperCase() === 'NULL') {
          row.push(null);
        } else {
          const num = Number(token);
          row.push(Number.isNaN(num) ? token : num);
        }
      }
    }
    if (row.length > 0) rows.push(row);
  }
  return rows;
}

async function importSqlDump(sqlFilePath, { clearExisting = true } = {}) {
  if (!fs.existsSync(sqlFilePath)) {
    throw new Error(`Faylka SQL lama helin: ${sqlFilePath}`);
  }

  const sql = fs.readFileSync(sqlFilePath, 'utf8');
  const mongoUri = process.env.MONGODB_URI
    || process.env.MONGO_URI
    || 'mongodb://127.0.0.1:27017/khandal_db';

  console.log(`📂 Akhrinta SQL dump: ${sqlFilePath}`);
  console.log(`🍃 Isku xirka MongoDB: ${mongoUri}`);
  await mongoose.connect(mongoUri);

  if (clearExisting) {
    console.log('🧹 Nadiifinta xogta tijaabada ah ee hore...');
    for (const model of Object.values(TABLE_MODEL_MAP)) {
      await model.collection.deleteMany({});
    }
  }

  const insertRegex = /INSERT INTO `([^`]+)`\s*\(([^)]+)\)\s*VALUES\s*([\s\S]*?);\s*(?=\n|$)/g;
  const counts = {};
  let match;

  while ((match = insertRegex.exec(sql)) !== null) {
    const tableName = match[1];
    const model = TABLE_MODEL_MAP[tableName];
    if (!model) continue;

    const columns = match[2].split(',').map((c) => c.trim().replace(/`/g, ''));
    const docIdx = columns.indexOf('doc');
    const idIdx = columns.indexOf('_id');
    const createdIdx = columns.indexOf('createdAt');
    const updatedIdx = columns.indexOf('updatedAt');

    if (docIdx === -1) continue;

    const rows = parseSqlValuesBlock(match[3]);
    let imported = 0;

    for (const row of rows) {
      const rawDoc = row[docIdx];
      if (!rawDoc || typeof rawDoc !== 'string') continue;

      let parsed;
      try {
        parsed = JSON.parse(rawDoc);
      } catch (err) {
        console.warn(`⚠️ JSON parse khalad miiska ${tableName} (_id=${row[idIdx]}): ${err.message}`);
        continue;
      }

      parsed = reviveDates(parsed);
      if (idIdx !== -1 && row[idIdx]) parsed._id = String(row[idIdx]);
      if (createdIdx !== -1 && row[createdIdx] && !parsed.createdAt) {
        parsed.createdAt = new Date(String(row[createdIdx]).replace(' ', 'T') + 'Z');
      }
      if (updatedIdx !== -1 && row[updatedIdx] && !parsed.updatedAt) {
        parsed.updatedAt = new Date(String(row[updatedIdx]).replace(' ', 'T') + 'Z');
      }

      await model.collection.updateOne(
        { _id: parsed._id },
        { $set: parsed },
        { upsert: true }
      );
      imported += 1;
    }

    counts[tableName] = (counts[tableName] || 0) + imported;
  }

  console.log('\n=====================================================');
  console.log('📊 NATIIJADA XOGTA LA SOO WAREEJIYAY:');
  console.log('=====================================================');
  console.table(
    Object.entries(counts).map(([table, count]) => ({
      Table: table,
      ImportedRecords: count,
    }))
  );

  await mongoose.disconnect();
  console.log('🎉 Dhammaan xogtii 1-da bilood si guul leh ayaa loogu shubay MongoDB!');
}

if (require.main === module) {
  const targetFile = process.argv[2] || path.join(__dirname, '../../../khangxld_khandal (1).sql');
  importSqlDump(targetFile, { clearExisting: true }).catch((err) => {
    console.error('❌ Khalad:', err);
    process.exit(1);
  });
}

module.exports = importSqlDump;
