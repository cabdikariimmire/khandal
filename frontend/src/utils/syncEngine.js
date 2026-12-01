import { apiFetch, getToken } from '../api';
import {
  getPendingOfflineSales,
  removeOfflineSale,
  getPendingOfflineOrders,
  removeOfflineOrder,
  setMeta,
  saveCachedProducts,
  getPendingCounts,
  getOfflineCountdown,
} from './offlineDb';

let isSyncing = false;

/**
 * Refreshes the local IndexedDB product catalog from server when online.
 */
export async function refreshProductsCache() {
  if (!navigator.onLine) return false;
  try {
    const token = getToken();
    if (token) {
      const res = await apiFetch('/api/products?limit=1000');
      const list = res.products || (Array.isArray(res) ? res : []);
      if (list && list.length) {
        await saveCachedProducts(list);
        await setMeta('lastOnlineSyncTime', Date.now());
        return true;
      }
    }
  } catch (err) {
    console.warn('[syncEngine] Failed to refresh products cache:', err?.message || err);
  }
  return false;
}

/**
 * Synchronizes queued offline POS sales and storefront orders to the backend.
 * 
 * @param {Object} options
 * @param {Function} [options.notify] Optional toast/alert notification callback
 * @param {Function} [options.refreshData] Optional callback to trigger dashboard UI refresh
 * @returns {Promise<{ success: boolean, syncedSales: number, syncedOrders: number, error?: string }>}
 */
export async function syncOfflineQueue({ notify, refreshData } = {}) {
  if (!navigator.onLine) {
    return { success: false, syncedSales: 0, syncedOrders: 0, reason: 'offline' };
  }

  if (isSyncing) {
    return { success: false, reason: 'already_syncing' };
  }

  isSyncing = true;
  let syncedSalesCount = 0;
  let syncedOrdersCount = 0;
  let hasErrors = false;

  try {
    const pendingSales = await getPendingOfflineSales();
    const pendingOrders = await getPendingOfflineOrders();

    // 1. SYNC OFFLINE POS SALES
    if (pendingSales && pendingSales.length > 0) {
      const batchPayload = pendingSales.map((item) => {
        const payload = item.payload || item;
        return {
          ...payload,
          idempotencyKey: item.idempotencyKey || payload.idempotencyKey || `ik_${item.id}`,
          isOfflineSale: true,
          offlineCreatedAt: item.createdAt || payload.createdAt || payload.offlineCreatedAt || new Date().toISOString(),
          localQueueId: item.id,
        };
      });

      let batchSuccess = false;

      // Try batch sync endpoint first: POST /api/sales/sync-batch
      try {
        const batchRes = await apiFetch('/api/sales/sync-batch', {
          method: 'POST',
          body: JSON.stringify({ sales: batchPayload }),
        });

        if (batchRes && (batchRes.success || batchRes.processedCount !== undefined)) {
          batchSuccess = true;
          for (const item of pendingSales) {
            await removeOfflineSale(item.id);
            syncedSalesCount++;
          }
        }
      } catch (batchErr) {
        console.warn('[syncEngine] Batch sync failed, falling back to individual sync:', batchErr?.message || batchErr);
      }

      // Fallback: Individual POST /api/sales
      if (!batchSuccess) {
        for (const item of pendingSales) {
          try {
            const payload = item.payload || item;
            const singlePayload = {
              ...payload,
              idempotencyKey: item.idempotencyKey || payload.idempotencyKey || `ik_${item.id}`,
              isOfflineSale: true,
              offlineCreatedAt: item.createdAt || payload.createdAt || payload.offlineCreatedAt || new Date().toISOString(),
            };

            const singleRes = await apiFetch('/api/sales', {
              method: 'POST',
              body: JSON.stringify(singlePayload),
            });

            if (singleRes && (singleRes._id || singleRes.sale || singleRes.invoiceNumber || singleRes.success !== false)) {
              await removeOfflineSale(item.id);
              syncedSalesCount++;
            }
          } catch (singleErr) {
            console.error(`[syncEngine] Failed to sync offline sale ${item.id}:`, singleErr?.message || singleErr);
            hasErrors = true;
          }
        }
      }
    }

    // 2. SYNC OFFLINE QR STOREFRONT ORDERS
    if (pendingOrders && pendingOrders.length > 0) {
      for (const item of pendingOrders) {
        try {
          const payload = item.payload || item;
          const orderRes = await fetch('/api/website/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

          if (orderRes.ok) {
            await removeOfflineOrder(item.id);
            syncedOrdersCount++;
          } else {
            console.warn(`[syncEngine] Order sync response not ok (${orderRes.status}) for ${item.id}`);
          }
        } catch (orderErr) {
          console.error(`[syncEngine] Failed to sync offline order ${item.id}:`, orderErr?.message || orderErr);
          hasErrors = true;
        }
      }
    }

    // 3. UPDATE LAST ONLINE SYNC TIMESTAMP
    const now = Date.now();
    await setMeta('lastOnlineSyncTime', now);

    // 4. REFRESH PRODUCT CATALOG CACHE
    await refreshProductsCache();

    // 5. TRIGGER DATA REFRESH IN CALLER / DASHBOARD
    if (typeof refreshData === 'function') {
      try {
        refreshData();
      } catch (refErr) {
        console.warn('[syncEngine] Error running refreshData callback:', refErr);
      }
    }

    // 6. BROADCAST SYNC EVENT
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('khandal:offline-sync-completed', {
          detail: {
            syncedSales: syncedSalesCount,
            syncedOrders: syncedOrdersCount,
            timestamp: now,
          },
        })
      );
    }

    // 7. USER NOTIFICATION
    const totalSynced = syncedSalesCount + syncedOrdersCount;
    if (totalSynced > 0) {
      const msg = `Xogta offline-ka si guul leh baa loo sync-gareeyey (${syncedSalesCount} iib, ${syncedOrdersCount} dalab).`;
      if (typeof notify === 'function') {
        notify({ type: 'success', message: msg });
      }
    }

    return {
      success: !hasErrors,
      syncedSales: syncedSalesCount,
      syncedOrders: syncedOrdersCount,
    };
  } catch (fatalErr) {
    console.error('[syncEngine] Fatal error during syncOfflineQueue:', fatalErr);
    return {
      success: false,
      syncedSales: syncedSalesCount,
      syncedOrders: syncedOrdersCount,
      error: fatalErr?.message || String(fatalErr),
    };
  } finally {
    isSyncing = false;
  }
}

/**
 * Initializes listeners for online/offline events and triggers automatic sync
 * whenever internet connectivity is restored.
 * 
 * @param {Object} options
 * @returns {Function} Cleanup function to remove event listeners
 */
export function initSyncListener({ notify, refreshData } = {}) {
  if (typeof window === 'undefined') return () => {};

  const handleOnline = () => {
    console.log('[syncEngine] Device came back ONLINE. Triggering sync...');
    window.dispatchEvent(new CustomEvent('khandal:online-status-changed', { detail: { online: true } }));
    syncOfflineQueue({ notify, refreshData });
  };

  const handleOffline = () => {
    console.log('[syncEngine] Device went OFFLINE.');
    window.dispatchEvent(new CustomEvent('khandal:online-status-changed', { detail: { online: false } }));
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);

  // If already online at startup, check if any pending items exist and sync
  if (navigator.onLine) {
    getPendingCounts().then(({ total }) => {
      if (total > 0) {
        console.log(`[syncEngine] Found ${total} pending offline items at startup. Starting sync...`);
        syncOfflineQueue({ notify, refreshData });
      }
    });
  }

  return () => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  };
}
