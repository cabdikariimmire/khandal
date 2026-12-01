/**
 * Zero-dependency IndexedDB wrapper for Khandal System PWA
 * Handles offline persistence for POS, Storefront, customer orders, and synchronization queues.
 */

const DB_NAME = 'KhandalOfflineDB';
const DB_VERSION = 1;

export const STORES = {
  PRODUCTS: 'products',
  CUSTOMERS: 'customers',
  OFFLINE_SALES: 'offline_sales',
  OFFLINE_ORDERS: 'offline_orders',
  APP_META: 'app_meta'
};

let dbPromise = null;

/**
 * Initializes and opens the IndexedDB database.
 * Upgrades schema with required object stores and indexes.
 * @returns {Promise<IDBDatabase>}
 */
export function initOfflineDb() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      console.warn('[offlineDb] IndexedDB is not supported in this environment.');
      return resolve(null);
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // 1. Products Store (cached items for POS & Storefront)
      if (!db.objectStoreNames.contains(STORES.PRODUCTS)) {
        const productStore = db.createObjectStore(STORES.PRODUCTS, { keyPath: 'id' });
        productStore.createIndex('barcode', 'barcode', { unique: false });
        productStore.createIndex('category', 'category', { unique: false });
        productStore.createIndex('name', 'name', { unique: false });
      }

      // 2. Customers Store (cached customer records)
      if (!db.objectStoreNames.contains(STORES.CUSTOMERS)) {
        const customerStore = db.createObjectStore(STORES.CUSTOMERS, { keyPath: 'id' });
        customerStore.createIndex('phone', 'phone', { unique: false });
        customerStore.createIndex('name', 'name', { unique: false });
      }

      // 3. Offline Sales Queue (POS transactions conducted while offline)
      if (!db.objectStoreNames.contains(STORES.OFFLINE_SALES)) {
        const salesStore = db.createObjectStore(STORES.OFFLINE_SALES, { keyPath: 'id' });
        salesStore.createIndex('status', 'status', { unique: false });
        salesStore.createIndex('idempotencyKey', 'idempotencyKey', { unique: true });
        salesStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      // 4. Offline Orders Queue (Customer QR self-service orders placed while offline)
      if (!db.objectStoreNames.contains(STORES.OFFLINE_ORDERS)) {
        const ordersStore = db.createObjectStore(STORES.OFFLINE_ORDERS, { keyPath: 'id' });
        ordersStore.createIndex('status', 'status', { unique: false });
        ordersStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      // 5. App Meta Store (Key-Value configuration: lastOnlineSyncTime, tenantInfo, lastKnownStock)
      if (!db.objectStoreNames.contains(STORES.APP_META)) {
        db.createObjectStore(STORES.APP_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onerror = (event) => {
      console.error('[offlineDb] Error opening IndexedDB:', event.target.error);
      reject(event.target.error);
    };
  });

  return dbPromise;
}

/**
 * Helper to perform an IDB transaction safely
 */
async function getStore(storeName, mode = 'readonly') {
  const db = await initOfflineDb();
  if (!db) return null;
  const tx = db.transaction(storeName, mode);
  return { tx, store: tx.objectStore(storeName) };
}

// ==========================================
// 1. PRODUCTS CACHE
// ==========================================

/**
 * Bulk saves or updates cached products in IndexedDB
 * @param {Array<Object>} products
 * @returns {Promise<boolean>}
 */
export async function saveCachedProducts(products = []) {
  const targetList = Array.isArray(products) ? products : [products];
  if (!targetList.length) return true;

  const access = await getStore(STORES.PRODUCTS, 'readwrite');
  if (!access) return false;
  const { tx, store } = access;

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(true);
    tx.onerror = (err) => reject(err);

    for (let index = 0; index < targetList.length; index++) {
      const item = targetList[index];
      const normalized = {
        ...item,
        id: String(item.id || item._id || `prod_${index}_${Date.now()}`)
      };
      store.put(normalized);
    }
  });
}

/**
 * Retrieves all cached products from IndexedDB
 * @returns {Promise<Array<Object>>}
 */
export async function getCachedProducts() {
  const access = await getStore(STORES.PRODUCTS, 'readonly');
  if (!access) return [];
  const { store } = access;

  return new Promise((resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = (err) => reject(err);
  });
}

// ==========================================
// 2. CUSTOMERS CACHE
// ==========================================

/**
 * Bulk saves or updates cached customer records
 * @param {Array<Object>} customers
 * @returns {Promise<boolean>}
 */
export async function saveCachedCustomers(customers = []) {
  const targetList = Array.isArray(customers) ? customers : [customers];
  if (!targetList.length) return true;

  const access = await getStore(STORES.CUSTOMERS, 'readwrite');
  if (!access) return false;
  const { tx, store } = access;

  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve(true);
    tx.onerror = (err) => reject(err);

    for (let index = 0; index < targetList.length; index++) {
      const cust = targetList[index];
      const normalized = {
        ...cust,
        id: String(cust.id || cust._id || `cust_${index}_${Date.now()}`)
      };
      store.put(normalized);
    }
  });
}

/**
 * Retrieves all cached customers
 * @returns {Promise<Array<Object>>}
 */
export async function getCachedCustomers() {
  const access = await getStore(STORES.CUSTOMERS, 'readonly');
  if (!access) return [];
  const { store } = access;

  return new Promise((resolve, reject) => {
    const request = store.getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = (err) => reject(err);
  });
}

// ==========================================
// 3. OFFLINE SALES QUEUE
// ==========================================

/**
 * Enqueues a newly completed offline POS sale into the pending sync queue.
 * @param {Object} sale
 * @returns {Promise<Object>} The enqueued sale record
 */
export async function enqueueOfflineSale(sale) {
  const access = await getStore(STORES.OFFLINE_SALES, 'readwrite');
  if (!access) throw new Error('IndexedDB not accessible');
  const { store } = access;

  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 9);
  const id = sale.id || `offline_sale_${timestamp}_${randomSuffix}`;
  const idempotencyKey = sale.idempotencyKey || `ik_${timestamp}_${randomSuffix}`;

  const entry = {
    id,
    idempotencyKey,
    payload: sale.payload || sale,
    createdAt: sale.createdAt || new Date().toISOString(),
    status: 'pending_sync',
    syncAttempts: 0,
    lastError: null
  };

  return new Promise((resolve, reject) => {
    const request = store.put(entry);
    request.onsuccess = () => resolve(entry);
    request.onerror = (err) => reject(err);
  });
}

/**
 * Retrieves all pending offline sales waiting to be synchronized
 * @returns {Promise<Array<Object>>}
 */
export async function getPendingOfflineSales() {
  const access = await getStore(STORES.OFFLINE_SALES, 'readonly');
  if (!access) return [];
  const { store } = access;

  return new Promise((resolve, reject) => {
    try {
      const index = store.index('status');
      const request = index.getAll('pending_sync');
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => {
        // Fallback to all items if index query fails
        const fallbackReq = store.getAll();
        fallbackReq.onsuccess = () => {
          const list = (fallbackReq.result || []).filter(item => item.status === 'pending_sync');
          resolve(list);
        };
        fallbackReq.onerror = (err) => reject(err);
      };
    } catch {
      const fallbackReq = store.getAll();
      fallbackReq.onsuccess = () => {
        const list = (fallbackReq.result || []).filter(item => item.status === 'pending_sync');
        resolve(list);
      };
      fallbackReq.onerror = (err) => reject(err);
    }
  });
}

/**
 * Removes or marks an offline sale as successfully synchronized
 * @param {string} id
 * @returns {Promise<boolean>}
 */
export async function removeOfflineSale(id) {
  const access = await getStore(STORES.OFFLINE_SALES, 'readwrite');
  if (!access) return false;
  const { store } = access;

  return new Promise((resolve, reject) => {
    const request = store.delete(String(id));
    request.onsuccess = () => resolve(true);
    request.onerror = (err) => reject(err);
  });
}

// ==========================================
// 4. OFFLINE ORDERS QUEUE (QR Self-Service)
// ==========================================

/**
 * Enqueues an offline customer order from QR storefront
 * @param {Object} order
 * @returns {Promise<Object>}
 */
export async function enqueueOfflineOrder(order) {
  const access = await getStore(STORES.OFFLINE_ORDERS, 'readwrite');
  if (!access) throw new Error('IndexedDB not accessible');
  const { store } = access;

  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 9);
  const id = order.id || `offline_order_${timestamp}_${randomSuffix}`;

  const entry = {
    id,
    payload: order.payload || order,
    createdAt: order.createdAt || new Date().toISOString(),
    status: 'pending_sync',
    syncAttempts: 0,
    lastError: null
  };

  return new Promise((resolve, reject) => {
    const request = store.put(entry);
    request.onsuccess = () => resolve(entry);
    request.onerror = (err) => reject(err);
  });
}

/**
 * Retrieves all pending offline QR customer orders
 * @returns {Promise<Array<Object>>}
 */
export async function getPendingOfflineOrders() {
  const access = await getStore(STORES.OFFLINE_ORDERS, 'readonly');
  if (!access) return [];
  const { store } = access;

  return new Promise((resolve, reject) => {
    try {
      const index = store.index('status');
      const request = index.getAll('pending_sync');
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => {
        const fallbackReq = store.getAll();
        fallbackReq.onsuccess = () => {
          const list = (fallbackReq.result || []).filter(item => item.status === 'pending_sync');
          resolve(list);
        };
        fallbackReq.onerror = (err) => reject(err);
      };
    } catch {
      const fallbackReq = store.getAll();
      fallbackReq.onsuccess = () => {
        const list = (fallbackReq.result || []).filter(item => item.status === 'pending_sync');
        resolve(list);
      };
      fallbackReq.onerror = (err) => reject(err);
    }
  });
}

/**
 * Removes an offline order after it has synced
 * @param {string} id
 * @returns {Promise<boolean>}
 */
export async function removeOfflineOrder(id) {
  const access = await getStore(STORES.OFFLINE_ORDERS, 'readwrite');
  if (!access) return false;
  const { store } = access;

  return new Promise((resolve, reject) => {
    const request = store.delete(String(id));
    request.onsuccess = () => resolve(true);
    request.onerror = (err) => reject(err);
  });
}

// ==========================================
// 5. APP META (Key-Value Store)
// ==========================================

/**
 * Sets a key-value pair in app_meta
 * @param {string} key
 * @param {any} val
 * @returns {Promise<boolean>}
 */
export async function setMeta(key, val) {
  const access = await getStore(STORES.APP_META, 'readwrite');
  if (!access) {
    try {
      localStorage.setItem(`khandal_meta_${key}`, JSON.stringify(val));
      return true;
    } catch {
      return false;
    }
  }
  const { store } = access;

  return new Promise((resolve, reject) => {
    const record = {
      key: String(key),
      value: val,
      updatedAt: new Date().toISOString()
    };
    const request = store.put(record);
    request.onsuccess = () => {
      // Also mirror critical meta to localStorage for synchronous fast checks
      try {
        localStorage.setItem(`khandal_meta_${key}`, JSON.stringify(val));
      } catch {}
      resolve(true);
    };
    request.onerror = (err) => reject(err);
  });
}

/**
 * Gets a value by key from app_meta
 * @param {string} key
 * @returns {Promise<any>}
 */
export async function getMeta(key) {
  const access = await getStore(STORES.APP_META, 'readonly');
  if (!access) {
    try {
      const item = localStorage.getItem(`khandal_meta_${key}`);
      return item ? JSON.parse(item) : null;
    } catch {
      return null;
    }
  }
  const { store } = access;

  return new Promise((resolve, reject) => {
    const request = store.get(String(key));
    request.onsuccess = () => {
      if (request.result && 'value' in request.result) {
        resolve(request.result.value);
      } else {
        // Fallback to localStorage mirror
        try {
          const item = localStorage.getItem(`khandal_meta_${key}`);
          resolve(item ? JSON.parse(item) : null);
        } catch {
          resolve(null);
        }
      }
    };
    request.onerror = (err) => reject(err);
  });
}

/**
 * Returns total count of all pending items (sales + orders) waiting for sync
 * @returns {Promise<{ salesCount: number, ordersCount: number, total: number }>}
 */
export async function getPendingCounts() {
  const [sales, orders] = await Promise.all([
    getPendingOfflineSales(),
    getPendingOfflineOrders()
  ]);
  return {
    salesCount: sales.length,
    ordersCount: orders.length,
    total: sales.length + orders.length
  };
}

/**
 * Clears an entire store (used during full logout or fresh tenant re-sync)
 * @param {string} storeName
 * @returns {Promise<boolean>}
 */
export async function clearOfflineStore(storeName) {
  const access = await getStore(storeName, 'readwrite');
  if (!access) return false;
  const { store } = access;

  return new Promise((resolve, reject) => {
    const request = store.clear();
    request.onsuccess = () => resolve(true);
    request.onerror = (err) => reject(err);
  });
}

// ==========================================
// 6. STOCK DEDUCTION & 72-HOUR COUNTDOWN POLICY
// ==========================================

/**
 * Deducts local stock in IndexedDB for a product after offline checkout
 * @param {string|number} productId
 * @param {number} qtySold
 * @returns {Promise<boolean>}
 */
export async function updateLocalProductStock(productId, qtySold) {
  const access = await getStore(STORES.PRODUCTS, 'readwrite');
  if (!access) return false;
  const { store } = access;

  return new Promise((resolve) => {
    const idStr = String(productId);
    const getReq = store.get(idStr);
    getReq.onsuccess = () => {
      let product = getReq.result;
      if (!product) {
        const allReq = store.getAll();
        allReq.onsuccess = () => {
          const found = (allReq.result || []).find((p) => String(p.id || p._id) === idStr);
          if (found) {
            const currentStock = Number(found.stockQuantity ?? found.stock ?? 0);
            found.stockQuantity = Math.max(0, currentStock - Number(qtySold || 0));
            if (found.stock !== undefined) found.stock = found.stockQuantity;
            store.put(found);
            resolve(true);
          } else {
            resolve(false);
          }
        };
        allReq.onerror = () => resolve(false);
        return;
      }
      const currentStock = Number(product.stockQuantity ?? product.stock ?? 0);
      product.stockQuantity = Math.max(0, currentStock - Number(qtySold || 0));
      if (product.stock !== undefined) product.stock = product.stockQuantity;
      store.put(product);
      resolve(true);
    };
    getReq.onerror = () => resolve(false);
  });
}

/**
 * Calculates 3-day (72h) offline grace period from lastOnlineSyncTime.
 * @returns {Promise<{ isExpired: boolean, remainingMs: number, remainingFormatted: string, lastSyncTime: number }>}
 */
export async function getOfflineCountdown() {
  let lastSyncTime = await getMeta('lastOnlineSyncTime');
  if (!lastSyncTime) {
    lastSyncTime = Date.now();
    await setMeta('lastOnlineSyncTime', lastSyncTime);
  }
  const MAX_OFFLINE_MS = 72 * 60 * 60 * 1000; // 72 hours
  const elapsed = Date.now() - Number(lastSyncTime);
  const remainingMs = Math.max(0, MAX_OFFLINE_MS - elapsed);
  const isExpired = remainingMs <= 0;

  const days = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
  const hours = Math.floor((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  const minutes = Math.floor((remainingMs % (60 * 60 * 1000)) / (60 * 1000));

  let remainingFormatted = '';
  if (days > 0) {
    remainingFormatted = `${days} maalmood iyo ${hours} saacadood`;
  } else if (hours > 0) {
    remainingFormatted = `${hours} saacadood iyo ${minutes} daqiiqo`;
  } else {
    remainingFormatted = `${minutes} daqiiqo`;
  }

  return {
    isExpired,
    remainingMs,
    remainingFormatted,
    lastSyncTime: Number(lastSyncTime)
  };
}

/**
 * Validates whether offline transactions are allowed within the 72h window.
 * Returns { allowed: boolean, error?: string, remainingFormatted?: string }
 */
export async function assertCanMakeOfflineSale() {
  const countdown = await getOfflineCountdown();
  if (countdown.isExpired) {
    return {
      allowed: false,
      error: 'Muddadii 3-da Maalmood (72h) ee Offline-ka way dhammaatay! Fadlan internet ku xir si xogta loo hubiyo.'
    };
  }
  return { allowed: true, ...countdown };
}
