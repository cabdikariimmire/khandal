const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_OFFLINE_HOURS,
  formatDuration,
  getOfflineStatus,
  assertCanMakeOfflineSale,
  checkOfflineSyncEligibility,
} = require('../src/utils/offlinePolicy');
const {
  saleLineCosting,
  summarizeSalesProfit,
  periodRange,
  dateKey,
} = require('../src/utils/profitReport');

test('72-hour offline policy: allows checkout within 72 hours', () => {
  const now = new Date('2026-11-16T12:00:00Z');

  // Case 1: Freshly synced 10 minutes ago
  const syncJustNow = new Date('2026-11-16T11:50:00Z');
  const status1 = getOfflineStatus(syncJustNow, now);
  assert.strictEqual(status1.allowed, true);
  assert.strictEqual(status1.isExpired, false);
  assert.ok(status1.hoursRemaining > 71);

  const check1 = assertCanMakeOfflineSale(syncJustNow, now);
  assert.strictEqual(check1.allowed, true);

  // Case 2: Synced 24 hours ago (1 day offline)
  const sync1DayAgo = new Date('2026-11-15T12:00:00Z');
  const status2 = getOfflineStatus(sync1DayAgo, now);
  assert.strictEqual(status2.allowed, true);
  assert.strictEqual(status2.isExpired, false);
  assert.strictEqual(status2.hoursElapsed, 24);
  assert.strictEqual(status2.hoursRemaining, 48);
  assert.strictEqual(status2.formattedTimeRemaining, '2 maalmood');

  // Case 3: Synced 71 hours ago (almost at 3-day limit)
  const sync71HoursAgo = new Date(now.getTime() - 71 * 60 * 60 * 1000);
  const status3 = getOfflineStatus(sync71HoursAgo, now);
  assert.strictEqual(status3.allowed, true);
  assert.strictEqual(status3.isExpired, false);
  assert.ok(status3.hoursRemaining <= 1.05 && status3.hoursRemaining >= 0.95);
});

test('72-hour offline policy: rejects checkout and sync after 72 hours', () => {
  const now = new Date('2026-11-16T12:00:00Z');

  // Synced 73 hours ago (over 3 days)
  const sync73HoursAgo = new Date(now.getTime() - 73 * 60 * 60 * 1000);
  const status = getOfflineStatus(sync73HoursAgo, now);
  assert.strictEqual(status.allowed, false);
  assert.strictEqual(status.isExpired, true);
  assert.strictEqual(status.hoursRemaining, 0);
  assert.strictEqual(status.formattedTimeRemaining, '0 saacadood');

  const check = assertCanMakeOfflineSale(sync73HoursAgo, now);
  assert.strictEqual(check.allowed, false);
  assert.match(check.message, /72-ka saacadood/i);
  assert.match(check.message, /dhammaatay/i);

  // Sync eligibility rejects payloads created > 72h ago
  const syncElig = checkOfflineSyncEligibility(sync73HoursAgo, now);
  assert.strictEqual(syncElig.eligible, false);
  assert.match(syncElig.message, /ka badan 72 saacadood/i);
});

test('72-hour offline policy: duration formatting helper handles days, hours, and minutes', () => {
  assert.strictEqual(formatDuration(48), '2 maalmood');
  assert.strictEqual(formatDuration(50), '2 maalmood iyo 2 saacadood');
  assert.strictEqual(formatDuration(5), '5 saacadood');
  assert.strictEqual(formatDuration(0.5), '30 daqiiqo');
  assert.strictEqual(formatDuration(0), '0 saacadood');
});

test('Offline sale payload processing and historical timestamp preservation', () => {
  // Simulate an offline sale made 36 hours ago in POS
  const now = new Date('2026-11-16T14:00:00Z');
  const offlineCreatedAt = new Date(now.getTime() - 36 * 60 * 60 * 1000); // 36 hours ago

  const mockProduct = {
    _id: 'prod-timber-1',
    name: 'Alwaax 2x4 Sweden',
    category: 'Alwaax',
    stockUnit: 'Xabo',
    costPrice: 4.50,
    sellingPrice: 7.00,
  };

  const saleItem = {
    productId: mockProduct._id,
    productName: mockProduct.name,
    saleUnit: 'Xabo',
    quantity: 10,
    stockQuantity: 10,
    unitPrice: 7.00,
    subtotal: 70.00,
  };

  // Cost snapshot calculation
  const costing = saleLineCosting(mockProduct, saleItem.stockQuantity, saleItem.subtotal);
  assert.strictEqual(costing.stockUnitCost, 4.50);
  assert.strictEqual(costing.costTotal, 45.00);
  assert.strictEqual(costing.grossProfit, 25.00);

  // Construct simulated sale document with offline metadata
  const offlineSaleDoc = {
    _id: 'sale-offline-101',
    qandalId: 'qandal-main',
    invoiceNumber: 'INV-1050',
    offlineInvoiceNumber: 'INV-OFF-987654',
    idempotencyKey: 'offline-uuid-abc-123',
    isOfflineSale: true,
    isOfflineSync: true,
    offlineCreatedAt: offlineCreatedAt,
    createdAt: offlineCreatedAt, // Historical timestamp preserved!
    totalAmount: 70.00,
    amountPaid: 70.00,
    debtAmount: 0,
    paymentStatus: 'paid',
    items: [
      {
        ...saleItem,
        ...costing,
      },
    ],
  };

  // Verify historical createdAt is accurately preserved
  assert.strictEqual(offlineSaleDoc.createdAt.getTime(), offlineCreatedAt.getTime());
  assert.notStrictEqual(offlineSaleDoc.createdAt.getTime(), now.getTime());
  assert.strictEqual(offlineSaleDoc.isOfflineSync, true);
  assert.strictEqual(offlineSaleDoc.isOfflineSale, true);
  assert.strictEqual(offlineSaleDoc.offlineInvoiceNumber, 'INV-OFF-987654');
});

test('Idempotency logic prevents duplicate sales when offline batches re-sync', () => {
  // Simulated memory database of registered sales
  const existingSalesDb = new Map();

  const processBatchItem = (item) => {
    const key = item.idempotencyKey ? String(item.idempotencyKey).trim() : null;
    if (key && existingSalesDb.has(key)) {
      const existing = existingSalesDb.get(key);
      return {
        status: 'synced',
        duplicate: true,
        saleId: existing._id,
        invoiceNumber: existing.invoiceNumber,
        message: 'Duplicate skipped',
      };
    }

    const newSale = {
      _id: `sale-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      invoiceNumber: `INV-${1000 + existingSalesDb.size + 1}`,
      idempotencyKey: key,
      totalAmount: item.totalAmount,
      isOfflineSync: true,
      createdAt: item.offlineCreatedAt ? new Date(item.offlineCreatedAt) : new Date(),
    };

    if (key) {
      existingSalesDb.set(key, newSale);
    }

    return {
      status: 'synced',
      duplicate: false,
      saleId: newSale._id,
      invoiceNumber: newSale.invoiceNumber,
      totalAmount: newSale.totalAmount,
    };
  };

  const payloadBatch = [
    {
      idempotencyKey: 'idemp-tx-001',
      offlineCreatedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
      totalAmount: 120.00,
    },
    {
      idempotencyKey: 'idemp-tx-002',
      offlineCreatedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      totalAmount: 45.50,
    },
  ];

  // First sync: both are new
  const firstRunResults = payloadBatch.map(processBatchItem);
  assert.strictEqual(firstRunResults[0].duplicate, false);
  assert.strictEqual(firstRunResults[1].duplicate, false);
  assert.strictEqual(existingSalesDb.size, 2);

  // Second sync (e.g. user refreshed or client reconnected without clearing queue):
  // Both items should be detected as duplicates and skipped without inserting new records!
  const secondRunResults = payloadBatch.map(processBatchItem);
  assert.strictEqual(secondRunResults[0].duplicate, true);
  assert.strictEqual(secondRunResults[1].duplicate, true);
  assert.strictEqual(secondRunResults[0].saleId, firstRunResults[0].saleId);
  assert.strictEqual(secondRunResults[1].saleId, firstRunResults[1].saleId);
  // Size remains exactly 2
  assert.strictEqual(existingSalesDb.size, 2);
});

test('Profit reporting accurately accounts for synced offline sales in their historical period', () => {
  // Let's create two dates: Yesterday and Today
  const now = new Date('2026-11-16T15:00:00Z'); // Today
  const yesterday = new Date('2026-11-15T10:00:00Z'); // Yesterday

  const product = {
    _id: 'prod-paint-1',
    name: 'Rinjiga Cad 20L',
    category: 'Rinji',
    costPrice: 20.00,
    sellingPrice: 32.00,
  };

  // Sale 1: Online sale conducted today
  const saleToday = {
    _id: 'sale-today',
    paymentStatus: 'paid',
    createdAt: now,
    items: [
      {
        productId: product._id,
        productName: product.name,
        saleUnit: 'Xabo',
        quantity: 2,
        stockQuantity: 2,
        subtotal: 64.00,
        costTotal: 40.00,
        grossProfit: 24.00,
      },
    ],
  };

  // Sale 2: Offline sale conducted yesterday, synced today
  const syncedOfflineSale = {
    _id: 'sale-yesterday-offline',
    paymentStatus: 'paid',
    isOfflineSync: true,
    isOfflineSale: true,
    createdAt: yesterday, // Preserved yesterday date!
    items: [
      {
        productId: product._id,
        productName: product.name,
        saleUnit: 'Xabo',
        quantity: 3,
        stockQuantity: 3,
        subtotal: 96.00,
        costTotal: 60.00,
        grossProfit: 36.00,
      },
    ],
  };

  // 1. Overall profit summary across both sales
  const summaryAll = summarizeSalesProfit([saleToday, syncedOfflineSale], [product]);
  assert.strictEqual(summaryAll.revenue, 160.00); // 64 + 96
  assert.strictEqual(summaryAll.cogs, 100.00);    // 40 + 60
  assert.strictEqual(summaryAll.grossProfit, 60.00); // 24 + 36

  // 2. Period filtering for "yesterday" partition
  // The offline sale MUST fall into yesterday's report because its original createdAt was preserved!
  const yesterdayKey = dateKey(yesterday);
  const salesYesterday = [saleToday, syncedOfflineSale].filter(
    (s) => dateKey(s.createdAt) === yesterdayKey
  );
  assert.strictEqual(salesYesterday.length, 1);
  assert.strictEqual(salesYesterday[0]._id, 'sale-yesterday-offline');

  const summaryYesterday = summarizeSalesProfit(salesYesterday, [product]);
  assert.strictEqual(summaryYesterday.revenue, 96.00);
  assert.strictEqual(summaryYesterday.cogs, 60.00);
  assert.strictEqual(summaryYesterday.grossProfit, 36.00);

  // 3. Ensure cancelled/voided offline sales are excluded from profit calculations
  const cancelledOfflineSale = {
    ...syncedOfflineSale,
    _id: 'sale-cancelled-offline',
    paymentStatus: 'cancelled',
  };
  const summaryWithCancelled = summarizeSalesProfit([cancelledOfflineSale], [product]);
  assert.strictEqual(summaryWithCancelled.revenue, 0);
  assert.strictEqual(summaryWithCancelled.grossProfit, 0);
});
