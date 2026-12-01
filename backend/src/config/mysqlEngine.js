const crypto = require('crypto');
const mysql = require('mysql2/promise');

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;

const newId = () => crypto.randomBytes(12).toString('hex');

const isValidObjectId = (val) => {
  if (!val) return false;
  if (typeof val === 'object' && val._id) return isValidObjectId(val._id);
  const str = String(val).trim();
  return /^[a-f0-9]{24}$/i.test(str);
};

const reviveDates = (_key, value) => {
  if (typeof value === 'string' && ISO_DATE_RE.test(value)) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return value;
};

const toPlain = (val) => {
  if (val === null || val === undefined) return val;
  if (val instanceof Date) return new Date(val.getTime());
  if (Array.isArray(val)) return val.map(toPlain);
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (typeof v !== 'function') {
        out[k] = toPlain(v);
      }
    }
    return out;
  }
  return val;
};

const cloneDeep = (obj) => toPlain(obj);

const toMysqlDateTime = (val) => {
  if (val === null || val === undefined || val === '') return null;
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace('T', ' ');
};

const normalizeIdValue = (val) => {
  if (val === null || val === undefined) return null;
  if (typeof val === 'object' && val._id !== undefined) return String(val._id);
  return String(val);
};

let pool = null;
let activeDbName = null;
let isConnected = false;
let lastError = null;
let initPromise = null;

// Serialize write operations in-process to prevent race conditions during concurrent atomic updates
let writeQueue = Promise.resolve();
const withWriteLock = (fn) => {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
};

const modelRegistry = new Map();

const parseConnectionConfig = (customDbName) => {
  if (process.env.NODE_ENV === 'test') {
    return {
      host: process.env.MYSQL_TEST_HOST || '127.0.0.1',
      port: Number(process.env.MYSQL_TEST_PORT || 3306),
      user: process.env.MYSQL_TEST_USER || 'root',
      password: process.env.MYSQL_TEST_PASSWORD !== undefined ? process.env.MYSQL_TEST_PASSWORD : '',
      database: customDbName || process.env.MYSQL_TEST_DATABASE || 'khandal_test_db',
    };
  }
  const urlStr = process.env.MYSQL_URL || process.env.DATABASE_URL;
  if (urlStr) {
    const parsed = new URL(urlStr);
    const dbFromUrl = parsed.pathname ? parsed.pathname.replace(/^\//, '') : '';
    return {
      host: parsed.hostname || 'localhost',
      port: Number(parsed.port || 3306),
      user: decodeURIComponent(parsed.username || 'khangxld_khandalstore'),
      password: decodeURIComponent(parsed.password || ''),
      database: customDbName || dbFromUrl || process.env.MYSQL_DATABASE || 'khangxld_khandal',
    };
  }
  return {
    host: process.env.MYSQL_HOST || 'localhost',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'khangxld_khandalstore',
    password: process.env.MYSQL_PASSWORD !== undefined ? process.env.MYSQL_PASSWORD : 'Shiine9090!',
    database: customDbName || process.env.MYSQL_DATABASE || 'khangxld_khandal',
  };
};

const TABLE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS qandals (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    name VARCHAR(191) NOT NULL,
    code VARCHAR(191) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    UNIQUE KEY uk_qandal_code (code),
    UNIQUE KEY uk_qandal_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS users (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    qandalId VARCHAR(36) NULL,
    username VARCHAR(191) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'staff',
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    UNIQUE KEY uk_user_username (username),
    INDEX idx_user_qandal (qandalId)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS products (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    qandalId VARCHAR(36) NOT NULL,
    name VARCHAR(191) NOT NULL,
    sku VARCHAR(191) NOT NULL DEFAULT '',
    category VARCHAR(191) NOT NULL DEFAULT 'Guud',
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    costPrice DECIMAL(14,4) NOT NULL DEFAULT 0,
    sellingPrice DECIMAL(14,4) NOT NULL DEFAULT 0,
    stockQuantity DECIMAL(14,6) NOT NULL DEFAULT 0,
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    INDEX idx_product_qandal (qandalId),
    INDEX idx_product_qandal_name (qandalId, name),
    INDEX idx_product_qandal_sku (qandalId, sku)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS product_categories (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    qandalId VARCHAR(36) NOT NULL,
    name VARCHAR(191) NOT NULL,
    isActive TINYINT(1) NOT NULL DEFAULT 1,
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    UNIQUE KEY uk_cat_qandal_name (qandalId, name),
    INDEX idx_cat_qandal (qandalId)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS product_stock_pieces (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    qandalId VARCHAR(36) NOT NULL,
    productId VARCHAR(36) NOT NULL,
    pieceCode VARCHAR(191) NOT NULL,
    remainingLength DECIMAL(14,6) NOT NULL DEFAULT 0,
    status VARCHAR(50) NOT NULL DEFAULT 'available',
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    UNIQUE KEY uk_piece_code (qandalId, pieceCode),
    INDEX idx_piece_lookup (qandalId, productId, status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS customers (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    qandalId VARCHAR(36) NOT NULL,
    name VARCHAR(191) NOT NULL,
    phone VARCHAR(100) NOT NULL DEFAULT '',
    currentDebt DECIMAL(14,2) NOT NULL DEFAULT 0,
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    INDEX idx_cust_qandal (qandalId),
    INDEX idx_cust_phone (qandalId, phone)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS suppliers (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    qandalId VARCHAR(36) NOT NULL,
    name VARCHAR(191) NOT NULL,
    phone VARCHAR(100) NOT NULL DEFAULT '',
    currentPayable DECIMAL(14,2) NOT NULL DEFAULT 0,
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    INDEX idx_supp_qandal (qandalId),
    INDEX idx_supp_name (qandalId, name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS sales (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    qandalId VARCHAR(36) NOT NULL,
    invoiceNumber VARCHAR(100) NOT NULL,
    idempotencyKey VARCHAR(191) NULL,
    customerId VARCHAR(36) NULL,
    totalAmount DECIMAL(14,2) NOT NULL DEFAULT 0,
    amountPaid DECIMAL(14,2) NOT NULL DEFAULT 0,
    debtAmount DECIMAL(14,2) NOT NULL DEFAULT 0,
    paymentStatus VARCHAR(50) NOT NULL DEFAULT 'paid',
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    INDEX idx_sale_qandal_created (qandalId, createdAt),
    UNIQUE KEY uk_sale_idempotency (qandalId, idempotencyKey)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS debts (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    qandalId VARCHAR(36) NOT NULL,
    type VARCHAR(50) NOT NULL,
    customerId VARCHAR(36) NULL,
    supplierId VARCHAR(36) NULL,
    saleId VARCHAR(36) NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'active',
    originalAmount DECIMAL(14,2) NOT NULL DEFAULT 0,
    remainingAmount DECIMAL(14,2) NOT NULL DEFAULT 0,
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    INDEX idx_debt_qandal_type_status (qandalId, type, status)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS expenses (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    qandalId VARCHAR(36) NOT NULL,
    title VARCHAR(191) NOT NULL,
    category VARCHAR(191) NOT NULL DEFAULT 'Guud',
    amount DECIMAL(14,2) NOT NULL DEFAULT 0,
    expenseDate DATETIME NULL,
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    INDEX idx_expense_qandal_date (qandalId, expenseDate)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS website_orders (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    orderNumber VARCHAR(191) NULL,
    qandalId VARCHAR(36) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'pending',
    totalAmount DECIMAL(14,2) NOT NULL DEFAULT 0,
    amountPaid DECIMAL(14,2) NOT NULL DEFAULT 0,
    saleId VARCHAR(36) NULL,
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    UNIQUE KEY uk_weborder_number (orderNumber),
    INDEX idx_weborder_qandal_status (qandalId, status, createdAt)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS audit_logs (
    _id VARCHAR(36) NOT NULL PRIMARY KEY,
    action VARCHAR(191) NOT NULL,
    actionType VARCHAR(50) NOT NULL DEFAULT 'update',
    targetType VARCHAR(100) NOT NULL DEFAULT 'General',
    severity VARCHAR(50) NOT NULL DEFAULT 'info',
    createdAt DATETIME NULL,
    updatedAt DATETIME NULL,
    doc LONGTEXT NOT NULL,
    INDEX idx_audit_created (createdAt)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

const ALL_TABLES = [
  'qandals',
  'users',
  'products',
  'product_categories',
  'product_stock_pieces',
  'customers',
  'suppliers',
  'sales',
  'debts',
  'expenses',
  'website_orders',
  'audit_logs',
];

const buildCandidateConfigs = (customDbName) => {
  const primary = parseConnectionConfig(customDbName);
  const candidates = [primary];

  if (primary.host === 'localhost') {
    candidates.push({ ...primary, host: '127.0.0.1' });
  } else if (primary.host === '127.0.0.1') {
    candidates.push({ ...primary, host: 'localhost' });
  }

  if (process.platform === 'win32' && process.env.NODE_ENV !== 'test') {
    candidates.push({
      host: '127.0.0.1',
      port: 3306,
      user: 'root',
      password: '',
      database: customDbName || 'khandal_db',
    });
  }

  return candidates;
};

const tryConnectCandidate = async (cfg) => {
  const candidatePool = mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4',
  });

  try {
    const conn = await candidatePool.getConnection();
    try {
      for (const ddl of TABLE_STATEMENTS) {
        await conn.query(ddl);
      }
    } finally {
      conn.release();
    }
    return candidatePool;
  } catch (err) {
    await candidatePool.end().catch(() => {});
    // Unknown database (1049): attempt CREATE DATABASE IF NOT EXISTS when permitted
    if (err && err.errno === 1049) {
      const bootstrap = await mysql.createConnection({
        host: cfg.host,
        port: cfg.port,
        user: cfg.user,
        password: cfg.password,
        charset: 'utf8mb4',
      });
      try {
        await bootstrap.query(
          `CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
        );
      } finally {
        await bootstrap.end().catch(() => {});
      }

      const retryPool = mysql.createPool({
        host: cfg.host,
        port: cfg.port,
        user: cfg.user,
        password: cfg.password,
        database: cfg.database,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        charset: 'utf8mb4',
      });
      const conn = await retryPool.getConnection();
      try {
        for (const ddl of TABLE_STATEMENTS) {
          await conn.query(ddl);
        }
      } finally {
        conn.release();
      }
      return retryPool;
    }
    throw err;
  }
};

const initMySQL = async (customDbName) => {
  const cfg = parseConnectionConfig(customDbName);

  // If pool already connected to the same DB, reuse it
  if (pool && isConnected && activeDbName === cfg.database) {
    return pool;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    if (pool) {
      await pool.end().catch(() => {});
      pool = null;
      isConnected = false;
    }

    const candidates = buildCandidateConfigs(customDbName);
    let lastAttemptErr = null;

    for (const candidate of candidates) {
      try {
        const connectedPool = await tryConnectCandidate(candidate);
        pool = connectedPool;
        isConnected = true;
        activeDbName = candidate.database;
        lastError = null;
        return pool;
      } catch (err) {
        lastAttemptErr = err;
      }
    }

    lastError = lastAttemptErr ? `${lastAttemptErr.code || ''} ${lastAttemptErr.message}`.trim() : 'Unknown MySQL error';
    throw lastAttemptErr;
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
};

const getPool = () => {
  if (!pool) {
    throw new Error(lastError || 'MySQL pool is not initialized. Call connectDB() first.');
  }
  return pool;
};

const getPoolAsync = async () => {
  if (!pool || !isConnected) {
    await initMySQL();
  }
  return getPool();
};

const getConnectionState = () => ({
  connected: isConnected,
  readyState: isConnected ? 1 : 0,
  database: activeDbName || null,
  lastError,
});

const dropAllTables = async () => {
  if (!pool) return;
  for (const table of ALL_TABLES) {
    await pool.query(`DELETE FROM \`${table}\``);
  }
};

const closeMySQL = async () => {
  if (pool) {
    await pool.end();
    pool = null;
    isConnected = false;
    activeDbName = null;
  }
};

const mapMysqlError = (err) => {
  if (err && (err.errno === 1062 || err.code === 'ER_DUP_ENTRY')) {
    err.code = 11000;
  }
  return err;
};

// Evaluate nested dot-path value
const getByPath = (obj, dotPath) => {
  if (!obj || !dotPath) return undefined;
  if (!dotPath.includes('.')) return obj[dotPath];
  const parts = dotPath.split('.');
  let cur = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[part];
  }
  return cur;
};

const setByPath = (obj, dotPath, value) => {
  if (!dotPath.includes('.')) {
    obj[dotPath] = value;
    return;
  }
  const parts = dotPath.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') {
      cur[parts[i]] = {};
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
};

const deleteByPath = (obj, dotPath) => {
  if (!dotPath.includes('.')) {
    delete obj[dotPath];
    return;
  }
  const parts = dotPath.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i += 1) {
    if (!cur || typeof cur[parts[i]] !== 'object') return;
    cur = cur[parts[i]];
  }
  if (cur) delete cur[parts[parts.length - 1]];
};

const comparableValue = (val) => {
  if (val instanceof Date) return val.getTime();
  if (typeof val === 'string' && ISO_DATE_RE.test(val)) return new Date(val).getTime();
  return val;
};

const valuesEqual = (a, b) => {
  if (a === b) return true;
  if ((a === null || a === undefined) && (b === null || b === undefined)) return true;
  if (a === null || a === undefined || b === null || b === undefined) return false;
  if (a instanceof Date || b instanceof Date) {
    return comparableValue(a) === comparableValue(b);
  }
  if (typeof a === 'object' && a._id) return String(a._id) === String(b);
  if (typeof b === 'object' && b._id) return String(a) === String(b._id);
  return String(a) === String(b) && (typeof a === typeof b || typeof a === 'string' || typeof b === 'string');
};

const matchesCondition = (fieldVal, cond) => {
  if (cond === null || cond === undefined) {
    return fieldVal === null || fieldVal === undefined;
  }
  if (cond instanceof RegExp) {
    return cond.test(String(fieldVal ?? ''));
  }
  if (cond instanceof Date) {
    return comparableValue(fieldVal) === cond.getTime();
  }
  if (typeof cond !== 'object' || Array.isArray(cond)) {
    return valuesEqual(fieldVal, cond);
  }

  // Operator object ($eq, $ne, $gt, $gte, $lt, $lte, $in, $nin, $regex)
  const ops = Object.keys(cond);
  const isOpObj = ops.some((k) => k.startsWith('$'));
  if (!isOpObj) {
    return JSON.stringify(fieldVal) === JSON.stringify(cond);
  }

  for (const op of ops) {
    const target = cond[op];
    if (op === '$regex') {
      const flags = cond.$options || '';
      const re = target instanceof RegExp ? target : new RegExp(target, flags);
      if (!re.test(String(fieldVal ?? ''))) return false;
    } else if (op === '$options') {
      // handled alongside $regex
    } else if (op === '$ne') {
      if (valuesEqual(fieldVal, target)) return false;
    } else if (op === '$eq') {
      if (!valuesEqual(fieldVal, target)) return false;
    } else if (op === '$in') {
      const arr = Array.isArray(target) ? target : [];
      if (!arr.some((item) => valuesEqual(fieldVal, item))) return false;
    } else if (op === '$nin') {
      const arr = Array.isArray(target) ? target : [];
      if (arr.some((item) => valuesEqual(fieldVal, item))) return false;
    } else if (op === '$gt') {
      if (fieldVal === null || fieldVal === undefined) return false;
      if (!(comparableValue(fieldVal) > comparableValue(target))) return false;
    } else if (op === '$gte') {
      if (fieldVal === null || fieldVal === undefined) return false;
      if (!(comparableValue(fieldVal) >= comparableValue(target))) return false;
    } else if (op === '$lt') {
      if (fieldVal === null || fieldVal === undefined) return false;
      if (!(comparableValue(fieldVal) < comparableValue(target))) return false;
    } else if (op === '$lte') {
      if (fieldVal === null || fieldVal === undefined) return false;
      if (!(comparableValue(fieldVal) <= comparableValue(target))) return false;
    }
  }
  return true;
};

const matchesFilter = (doc, filter) => {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or') {
      if (!Array.isArray(cond) || !cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (key === '$and') {
      if (!Array.isArray(cond) || !cond.every((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const fieldVal = getByPath(doc, key);
    if (!matchesCondition(fieldVal, cond)) return false;
  }
  return true;
};

const sortDocs = (docs, sortSpec) => {
  if (!sortSpec || Object.keys(sortSpec).length === 0) return docs;
  const entries = Object.entries(sortSpec);
  return [...docs].sort((a, b) => {
    for (const [field, dir] of entries) {
      const order = dir === -1 || dir === 'desc' ? -1 : 1;
      const va = comparableValue(getByPath(a, field));
      const vb = comparableValue(getByPath(b, field));
      if (va === vb) continue;
      if (va === null || va === undefined) return -1 * order;
      if (vb === null || vb === undefined) return 1 * order;
      if (typeof va === 'string' && typeof vb === 'string') {
        const cmp = va.localeCompare(vb);
        if (cmp !== 0) return cmp * order;
      } else if (va < vb) {
        return -1 * order;
      } else if (va > vb) {
        return 1 * order;
      }
    }
    return 0;
  });
};

const applyProjection = (doc, selectSpec) => {
  if (!selectSpec) return doc;
  const tokens = String(selectSpec).trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return doc;

  const isExclusion = tokens.every((t) => t.startsWith('-'));
  if (isExclusion) {
    const excluded = new Set(tokens.map((t) => t.slice(1)));
    const copy = { ...doc };
    for (const f of excluded) delete copy[f];
    return copy;
  }

  const result = {};
  if (!tokens.includes('-_id') && doc._id !== undefined) {
    result._id = doc._id;
  }
  for (const t of tokens) {
    if (t.startsWith('-')) continue;
    if (doc[t] !== undefined) result[t] = doc[t];
  }
  return result;
};

const applyUpdateOps = (doc, update, isInsert = false) => {
  if (!update || typeof update !== 'object') return doc;
  const keys = Object.keys(update);
  const hasOperators = keys.some((k) => k.startsWith('$'));

  if (!hasOperators) {
    for (const [k, v] of Object.entries(update)) {
      setByPath(doc, k, cloneDeep(v));
    }
    return doc;
  }

  if (update.$set) {
    for (const [k, v] of Object.entries(update.$set)) {
      setByPath(doc, k, cloneDeep(v));
    }
  }
  if (isInsert && update.$setOnInsert) {
    for (const [k, v] of Object.entries(update.$setOnInsert)) {
      setByPath(doc, k, cloneDeep(v));
    }
  }
  if (update.$unset) {
    for (const k of Object.keys(update.$unset)) {
      deleteByPath(doc, k);
    }
  }
  if (update.$inc) {
    for (const [k, delta] of Object.entries(update.$inc)) {
      const current = Number(getByPath(doc, k) || 0);
      setByPath(doc, k, current + Number(delta));
    }
  }
  if (update.$push) {
    for (const [k, val] of Object.entries(update.$push)) {
      let arr = getByPath(doc, k);
      if (!Array.isArray(arr)) {
        arr = [];
        setByPath(doc, k, arr);
      }
      if (val && typeof val === 'object' && Array.isArray(val.$each)) {
        for (const item of val.$each) arr.push(cloneDeep(item));
      } else {
        arr.push(cloneDeep(val));
      }
    }
  }
  return doc;
};

const createModel = (modelName, config) => {
  const {
    tableName,
    defaults = {},
    columns = [],
    refs = {},
    preSave = null,
    methods = {},
    validate = null,
  } = config;

  const applyDefaults = (rawData = {}) => {
    const out = cloneDeep(rawData);
    if (!out._id) out._id = newId();
    for (const [key, defVal] of Object.entries(defaults)) {
      if (out[key] === undefined) {
        out[key] = typeof defVal === 'function' ? defVal(out) : cloneDeep(defVal);
      }
    }
    return out;
  };

  const wrapDocument = (rawData, { isNew = false, persisted = null, skipDefaults = false } = {}) => {
    const doc = skipDefaults ? cloneDeep(rawData) : applyDefaults(rawData);
    const snapshot = persisted ? cloneDeep(persisted) : (isNew ? {} : cloneDeep(doc));

    Object.defineProperty(doc, '_isNew', { value: isNew, writable: true, enumerable: false });
    Object.defineProperty(doc, '_persistedSnapshot', { value: snapshot, writable: true, enumerable: false });

    doc.isModified = function (field) {
      if (this._isNew) return true;
      if (!field) {
        return JSON.stringify(this) !== JSON.stringify(this._persistedSnapshot);
      }
      return JSON.stringify(this[field]) !== JSON.stringify(this._persistedSnapshot[field]);
    };

    doc.toObject = function () {
      return cloneDeep(this);
    };

    doc.toJSON = function () {
      return cloneDeep(this);
    };

    for (const [methodName, fn] of Object.entries(methods)) {
      Object.defineProperty(doc, methodName, {
        value: fn,
        writable: true,
        enumerable: false,
      });
    }

    doc.save = async function () {
      return withWriteLock(async () => {
        const now = new Date();
        if (!this.createdAt) this.createdAt = now;
        this.updatedAt = now;

        if (validate) {
          validate(this);
        }
        if (preSave) {
          await preSave.call(this);
        }

        const plain = cloneDeep(this);
        const rowCols = buildRowColumns(plain);
        const colNames = ['_id', ...columns.map((c) => c.name), 'createdAt', 'updatedAt', 'doc'];
        const placeholders = colNames.map(() => '?').join(', ');
        const updates = colNames
          .filter((c) => c !== '_id')
          .map((c) => `\`${c}\` = VALUES(\`${c}\`)`)
          .join(', ');

        const values = [
          String(plain._id),
          ...columns.map((c) => rowCols[c.name]),
          toMysqlDateTime(plain.createdAt),
          toMysqlDateTime(plain.updatedAt),
          JSON.stringify(plain),
        ];

        try {
          const activePool = await getPoolAsync();
          await activePool.query(
            `INSERT INTO \`${tableName}\` (${colNames.map((c) => `\`${c}\``).join(', ')}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updates}`,
            values
          );
        } catch (err) {
          throw mapMysqlError(err);
        }

        this._isNew = false;
        this._persistedSnapshot = cloneDeep(plain);
        return this;
      });
    };

    return doc;
  };

  const buildRowColumns = (doc) => {
    const out = {};
    for (const col of columns) {
      let val = col.get ? col.get(doc) : doc[col.name];
      if (col.type === 'id') {
        val = normalizeIdValue(val);
      } else if (col.type === 'datetime') {
        val = toMysqlDateTime(val);
      } else if (col.type === 'number') {
        val = val === null || val === undefined || val === '' ? (col.nullable ? null : 0) : Number(val);
      } else if (col.type === 'boolean') {
        val = val ? 1 : 0;
      } else {
        if (val === undefined || val === null) {
          val = col.nullable ? null : (col.default ?? '');
        } else {
          val = String(val);
          if (col.maxLength && val.length > col.maxLength) {
            val = val.slice(0, col.maxLength);
          }
        }
      }
      out[col.name] = val;
    }
    return out;
  };

  // Fetch matching rows from MySQL using indexed SQL pushdown when possible
  const fetchCandidateRows = async (filter = {}, conn = null) => {
    const executor = conn || (await getPoolAsync());
    const whereClauses = [];
    const params = [];

    if (filter && typeof filter === 'object') {
      if (filter._id !== undefined && (typeof filter._id === 'string' || typeof filter._id === 'number')) {
        whereClauses.push('`_id` = ?');
        params.push(String(filter._id));
      }
      if (filter.qandalId !== undefined && (typeof filter.qandalId === 'string' || typeof filter.qandalId === 'number')) {
        whereClauses.push('`qandalId` = ?');
        params.push(String(filter.qandalId));
      }
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const [rows] = await executor.query(`SELECT doc FROM \`${tableName}\` ${whereSql}`, params);

    const docs = [];
    for (const row of rows) {
      const parsed = JSON.parse(row.doc, reviveDates);
      if (matchesFilter(parsed, filter)) {
        docs.push(parsed);
      }
    }
    return docs;
  };

  const persistPlainUpdate = async (plain, conn = null) => {
    const executor = conn || (await getPoolAsync());
    const now = new Date();
    if (!plain.createdAt) plain.createdAt = now;
    plain.updatedAt = now;

    if (validate) validate(plain);

    const rowCols = buildRowColumns(plain);
    const colNames = ['_id', ...columns.map((c) => c.name), 'createdAt', 'updatedAt', 'doc'];
    const placeholders = colNames.map(() => '?').join(', ');
    const updates = colNames
      .filter((c) => c !== '_id')
      .map((c) => `\`${c}\` = VALUES(\`${c}\`)`)
      .join(', ');

    const values = [
      String(plain._id),
      ...columns.map((c) => rowCols[c.name]),
      toMysqlDateTime(plain.createdAt),
      toMysqlDateTime(plain.updatedAt),
      JSON.stringify(plain),
    ];

    try {
      await executor.query(
        `INSERT INTO \`${tableName}\` (${colNames.map((c) => `\`${c}\``).join(', ')}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updates}`,
        values
      );
    } catch (err) {
      throw mapMysqlError(err);
    }
  };

  function Model(data) {
    return wrapDocument(data, { isNew: true });
  }

  class QueryBuilder {
    constructor(filter, single = false) {
      this._filter = filter || {};
      this._single = single;
      this._sort = null;
      this._limit = null;
      this._select = null;
      this._populates = [];
      this._lean = false;
    }

    sort(spec) {
      this._sort = spec;
      return this;
    }

    limit(n) {
      this._limit = Number(n);
      return this;
    }

    select(spec) {
      this._select = spec;
      return this;
    }

    populate(field, selectSpec) {
      this._populates.push({ field, selectSpec });
      return this;
    }

    lean() {
      this._lean = true;
      return this;
    }

    async exec() {
      let docs = await fetchCandidateRows(this._filter);
      if (this._sort) docs = sortDocs(docs, this._sort);
      if (this._single) {
        docs = docs.slice(0, 1);
      } else if (this._limit !== null && Number.isFinite(this._limit)) {
        docs = docs.slice(0, this._limit);
      }

      if (this._populates.length > 0 && docs.length > 0) {
        for (const { field, selectSpec } of this._populates) {
          const refModelName = refs[field];
          const refModel = refModelName ? modelRegistry.get(refModelName) : null;
          if (!refModel) continue;

          const ids = [...new Set(docs.map((d) => normalizeIdValue(d[field])).filter(Boolean))];
          const refMap = new Map();
          if (ids.length > 0) {
            const refDocs = await refModel.find({ _id: { $in: ids } }).lean();
            for (const rd of refDocs) {
              const projected = selectSpec ? applyProjection(rd, selectSpec) : rd;
              refMap.set(String(rd._id), projected);
            }
          }
          for (const d of docs) {
            const key = normalizeIdValue(d[field]);
            if (key && refMap.has(key)) {
              d[field] = refMap.get(key);
            }
          }
        }
      }

      const formatOne = (plain) => {
        const projected = this._select ? applyProjection(plain, this._select) : plain;
        if (this._lean) return projected;
        return wrapDocument(projected, { isNew: false, persisted: plain, skipDefaults: Boolean(this._select) });
      };

      if (this._single) {
        return docs.length > 0 ? formatOne(docs[0]) : null;
      }
      return docs.map(formatOne);
    }

    then(resolve, reject) {
      return this.exec().then(resolve, reject);
    }

    catch(reject) {
      return this.exec().catch(reject);
    }
  }

  Model.find = (filter = {}) => new QueryBuilder(filter, false);
  Model.findOne = (filter = {}) => new QueryBuilder(filter, true);
  Model.findById = (id) => {
    if (!id) {
      const qb = new QueryBuilder({ _id: '__none__' }, true);
      qb.exec = async () => null;
      return qb;
    }
    return new QueryBuilder({ _id: normalizeIdValue(id) }, true);
  };

  Model.create = async (data) => {
    const instance = new Model(data);
    await instance.save();
    return instance;
  };

  Model.insertMany = async (items = [], options = {}) => {
    const ordered = options.ordered !== false;
    const inserted = [];
    for (const item of items) {
      try {
        const doc = await Model.create(item);
        inserted.push(doc);
      } catch (err) {
        if (ordered) throw err;
      }
    }
    return inserted;
  };

  Model.findOneAndUpdate = async (filter, update, options = {}) => {
    return withWriteLock(async () => {
      const conn = await (await getPoolAsync()).getConnection();
      try {
        await conn.beginTransaction();
        let docs = await fetchCandidateRows(filter, conn);
        if (options.sort) docs = sortDocs(docs, options.sort);

        const returnAfter = options.new === true || options.returnDocument === 'after';

        if (docs.length === 0) {
          if (!options.upsert) {
            await conn.rollback();
            return null;
          }
          const base = {};
          for (const [k, v] of Object.entries(filter || {})) {
            if (!k.startsWith('$') && (typeof v !== 'object' || v === null || v instanceof Date)) {
              setByPath(base, k, cloneDeep(v));
            }
          }
          let created = applyDefaults(base);
          created = applyUpdateOps(created, update, true);
          if (preSave) {
            const wrapped = wrapDocument(created, { isNew: true });
            await preSave.call(wrapped);
            created = cloneDeep(wrapped);
          }
          await persistPlainUpdate(created, conn);
          await conn.commit();
          return wrapDocument(created, { isNew: false, persisted: created });
        }

        const original = cloneDeep(docs[0]);
        let updated = cloneDeep(docs[0]);
        updated = applyUpdateOps(updated, update, false);
        await persistPlainUpdate(updated, conn);
        await conn.commit();

        const resultPlain = returnAfter ? updated : original;
        return wrapDocument(resultPlain, { isNew: false, persisted: updated });
      } catch (err) {
        await conn.rollback().catch(() => {});
        throw mapMysqlError(err);
      } finally {
        conn.release();
      }
    });
  };

  Model.findByIdAndUpdate = (id, update, options = {}) => {
    if (!id) return Promise.resolve(null);
    return Model.findOneAndUpdate({ _id: normalizeIdValue(id) }, update, options);
  };

  Model.findOneAndDelete = async (filter) => {
    return withWriteLock(async () => {
      const docs = await fetchCandidateRows(filter);
      if (docs.length === 0) return null;
      const target = docs[0];
      const activePool = await getPoolAsync();
      await activePool.query(`DELETE FROM \`${tableName}\` WHERE \`_id\` = ?`, [String(target._id)]);
      return wrapDocument(target, { isNew: false, persisted: target });
    });
  };

  Model.updateOne = async (filter, update) => {
    return withWriteLock(async () => {
      const conn = await (await getPoolAsync()).getConnection();
      try {
        await conn.beginTransaction();
        const docs = await fetchCandidateRows(filter, conn);
        if (docs.length === 0) {
          await conn.commit();
          return { matchedCount: 0, modifiedCount: 0 };
        }
        const updated = applyUpdateOps(cloneDeep(docs[0]), update, false);
        await persistPlainUpdate(updated, conn);
        await conn.commit();
        return { matchedCount: 1, modifiedCount: 1 };
      } catch (err) {
        await conn.rollback().catch(() => {});
        throw mapMysqlError(err);
      } finally {
        conn.release();
      }
    });
  };

  Model.updateMany = async (filter, update) => {
    return withWriteLock(async () => {
      const conn = await (await getPoolAsync()).getConnection();
      try {
        await conn.beginTransaction();
        const docs = await fetchCandidateRows(filter, conn);
        for (const doc of docs) {
          const updated = applyUpdateOps(cloneDeep(doc), update, false);
          await persistPlainUpdate(updated, conn);
        }
        await conn.commit();
        return { matchedCount: docs.length, modifiedCount: docs.length };
      } catch (err) {
        await conn.rollback().catch(() => {});
        throw mapMysqlError(err);
      } finally {
        conn.release();
      }
    });
  };

  Model.deleteOne = async (filter) => {
    return withWriteLock(async () => {
      const docs = await fetchCandidateRows(filter);
      if (docs.length === 0) return { deletedCount: 0 };
      const activePool = await getPoolAsync();
      await activePool.query(`DELETE FROM \`${tableName}\` WHERE \`_id\` = ?`, [String(docs[0]._id)]);
      return { deletedCount: 1 };
    });
  };

  Model.deleteMany = async (filter = {}) => {
    return withWriteLock(async () => {
      const activePool = await getPoolAsync();
      if (!filter || Object.keys(filter).length === 0) {
        const [res] = await activePool.query(`DELETE FROM \`${tableName}\``);
        return { deletedCount: res.affectedRows || 0 };
      }
      const docs = await fetchCandidateRows(filter);
      if (docs.length === 0) return { deletedCount: 0 };
      const ids = docs.map((d) => String(d._id));
      const placeholders = ids.map(() => '?').join(', ');
      const [res] = await activePool.query(
        `DELETE FROM \`${tableName}\` WHERE \`_id\` IN (${placeholders})`,
        ids
      );
      return { deletedCount: res.affectedRows || 0 };
    });
  };

  Model.countDocuments = async (filter = {}) => {
    const docs = await fetchCandidateRows(filter);
    return docs.length;
  };

  Model.exists = async (filter = {}) => {
    const docs = await fetchCandidateRows(filter);
    return docs.length > 0 ? { _id: docs[0]._id } : null;
  };

  Model.aggregate = async (pipeline = []) => {
    let rows = await fetchCandidateRows({});
    for (const stage of pipeline) {
      if (stage.$match) {
        rows = rows.filter((doc) => matchesFilter(doc, stage.$match));
      } else if (stage.$group) {
        const groupSpec = stage.$group;
        const idExpr = groupSpec._id;
        const groups = new Map();

        for (const doc of rows) {
          let groupKey = null;
          if (typeof idExpr === 'string' && idExpr.startsWith('$')) {
            groupKey = getByPath(doc, idExpr.slice(1));
          } else {
            groupKey = idExpr;
          }
          const mapKey = groupKey === null || groupKey === undefined ? '__null__' : String(groupKey);
          if (!groups.has(mapKey)) {
            const init = { _id: groupKey };
            for (const field of Object.keys(groupSpec)) {
              if (field !== '_id') init[field] = 0;
            }
            groups.set(mapKey, init);
          }

          const acc = groups.get(mapKey);
          for (const [field, expr] of Object.entries(groupSpec)) {
            if (field === '_id') continue;
            if (expr && typeof expr === 'object' && expr.$sum !== undefined) {
              if (typeof expr.$sum === 'number') {
                acc[field] += expr.$sum;
              } else if (typeof expr.$sum === 'string' && expr.$sum.startsWith('$')) {
                acc[field] += Number(getByPath(doc, expr.$sum.slice(1)) || 0);
              }
            }
          }
        }

        rows = Array.from(groups.values());
      } else if (stage.$sort) {
        rows = sortDocs(rows, stage.$sort);
      } else if (stage.$limit) {
        rows = rows.slice(0, stage.$limit);
      }
    }
    return rows;
  };

  modelRegistry.set(modelName, Model);
  return Model;
};

module.exports = {
  newId,
  isValidObjectId,
  initMySQL,
  getPool,
  getConnectionState,
  dropAllTables,
  closeMySQL,
  createModel,
};
