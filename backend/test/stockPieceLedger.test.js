const test = require('node:test');
const assert = require('node:assert/strict');
const connectDB = require('../src/config/db');
const Qandal = require('../src/models/Qandal');
const Product = require('../src/models/Product');
const ProductStockPiece = require('../src/models/ProductStockPiece');
const {
  consumeProductStock,
  receiveStockPieces,
  syncProductStockPieces,
} = require('../src/utils/stockPieceLedger');

const testDbName = process.env.MYSQL_TEST_DATABASE_PIECES || 'khandal_piece_ledger_test';

test('piece ledger keeps remaining length across repeated and concurrent cuts for pipes and timber', async (t) => {
  try {
    await connectDB(testDbName, { autoSeed: false, throwOnError: true });
    await connectDB.dropAllTables();
  } catch (err) {
    t.skip('Local MySQL test database not reachable, skipping integration test: ' + err.message);
    return;
  }
  t.after(async () => {
    try {
      await connectDB.dropAllTables();
      await connectDB.closeDB();
    } catch (_) {}
  });

  const qandal = await Qandal.create({ name: 'Piece Ledger Qandal', code: 'piece-ledger-qandal', status: 'active' });
  const product = await Product.create({
    qandalId: qandal._id,
    name: 'PVC Pipe 6m',
    category: 'Pipes and Plumbing Accessories',
    unit: 'Mitir',
    stockUnit: 'Mitir',
    stockQuantity: 6,
    stockTracking: 'remaining_ledger',
    pieceLength: 6,
    dimensions: { length: 6 },
    sellingPrice: 2,
    saleUnits: [{ name: 'Mitir', fromStock: 1, price: 2, minQuantity: 1, step: 1 }],
  });

  const first = await consumeProductStock({ product, qandalId: qandal._id, quantity: 2 });
  assert.equal(first.movements.length, 1);
  assert.equal(first.movements[0].beforeLength, 6);
  assert.equal(first.movements[0].length, 2);
  assert.equal(first.movements[0].remainingLength, 4);
  assert.ok(first.movements[0].pieceCode);
  assert.ok(first.movements[0].sourcePieceId);

  let piece = await ProductStockPiece.findOne({ productId: product._id });
  assert.equal(piece.originalLength, 6);
  assert.equal(piece.remainingLength, 4);
  const firstSaleEntry = piece.cutHistory.find((entry) => entry.movementType === 'sale');
  assert.ok(firstSaleEntry);
  assert.equal(String(firstSaleEntry.sourcePieceId), String(piece._id));
  assert.equal(firstSaleEntry.sourcePieceCode, piece.pieceCode);
  assert.equal(firstSaleEntry.beforeLength, 6);
  assert.equal(firstSaleEntry.length, 2);
  assert.equal(firstSaleEntry.remainingLength, 4);

  const refreshed = await Product.findById(product._id);
  const second = await consumeProductStock({ product: refreshed, qandalId: qandal._id, quantity: 1 });
  assert.equal(second.movements[0].beforeLength, 4);
  assert.equal(second.movements[0].length, 1);
  assert.equal(second.movements[0].remainingLength, 3);

  const current = await Product.findById(product._id);
  const results = await Promise.allSettled([
    consumeProductStock({ product: current, qandalId: qandal._id, quantity: 2 }),
    consumeProductStock({ product: current, qandalId: qandal._id, quantity: 2 }),
  ]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal((await Product.findById(product._id)).stockQuantity, 1);
  piece = await ProductStockPiece.findOne({ productId: product._id });
  assert.equal(piece.remainingLength, 1);
  assert.ok(piece.cutHistory.length >= 4);

  await assert.rejects(
    consumeProductStock({ product: await Product.findById(product._id), qandalId: qandal._id, quantity: 2 }),
    /kuma filna|is beddelay/,
  );

  // Pipe remaining-length ledger: shortest available piece first, fractional cuts without float drift
  const cuttablePipe = await Product.create({
    qandalId: qandal._id,
    name: 'Heavy Duty Pipe 10m',
    category: 'Pipes and Plumbing Accessories',
    materialType: 'Plastic/PVC',
    unit: 'Mitir',
    stockUnit: 'Mitir',
    stockQuantity: 10,
    stockTracking: 'remaining_ledger',
    offcutPolicy: 'track_remaining',
    pieceLength: 6,
    dimensions: { length: 6 },
    sellingPrice: 3,
    saleUnits: [{ name: 'Mitir', fromStock: 1, price: 3, minQuantity: 0.5, step: 0.25 }],
  });
  await receiveStockPieces({
    product: cuttablePipe,
    qandalId: qandal._id,
    pieceLengths: [6, 4],
  });

  // Cut 1.3m -> should consume from the shortest available piece (4m), leaving 2.7m
  const pipeCut1 = await consumeProductStock({ product: cuttablePipe, qandalId: qandal._id, quantity: 1.3 });
  assert.equal(pipeCut1.movements.length, 1);
  assert.equal(pipeCut1.movements[0].beforeLength, 4);
  assert.equal(pipeCut1.movements[0].length, 1.3);
  assert.equal(pipeCut1.movements[0].remainingLength, 2.7);

  // Cut 1.4m -> should continue consuming from the 2.7m piece, leaving exact 1.3m (not 1.3000000000000003)
  const pipeCut2 = await consumeProductStock({ product: await Product.findById(cuttablePipe._id), qandalId: qandal._id, quantity: 1.4 });
  assert.equal(pipeCut2.movements.length, 1);
  assert.equal(pipeCut2.movements[0].beforeLength, 2.7);
  assert.equal(pipeCut2.movements[0].length, 1.4);
  assert.equal(pipeCut2.movements[0].remainingLength, 1.3);

  // Multi-piece legacy migration splits total stock by pieceLength safely for pipes
  const legacyPipe = await Product.create({
    qandalId: qandal._id,
    name: 'Legacy Tuubo 12m',
    category: 'Pipes and Plumbing Accessories',
    unit: 'Mitir',
    stockUnit: 'Mitir',
    stockQuantity: 12,
    stockTracking: 'piece_length',
    pieceLength: 6,
    dimensions: { length: 6 },
    sellingPrice: 2.5,
    saleUnits: [{ name: 'Mitir', fromStock: 1, price: 2.5, minQuantity: 1, step: 0.5 }],
  });
  const legacyCut = await consumeProductStock({ product: legacyPipe, qandalId: qandal._id, quantity: 2.5 });
  assert.equal(legacyCut.movements.length, 1);
  assert.equal(legacyCut.movements[0].beforeLength, 6);
  assert.equal(legacyCut.movements[0].remainingLength, 3.5);
  const legacyPieces = await ProductStockPiece.find({ productId: legacyPipe._id }).sort({ remainingLength: 1 });
  assert.equal(legacyPieces.length, 2);
  assert.equal(legacyPieces[0].remainingLength, 3.5);
  assert.equal(legacyPieces[1].remainingLength, 6);

  // Syncing untracked stock increase adds new tracked pieces without duplicating existing ones
  legacyPipe.stockQuantity = 15.5;
  await legacyPipe.save();
  await syncProductStockPieces({ product: legacyPipe, qandalId: qandal._id });
  const syncedPieces = await ProductStockPiece.find({ productId: legacyPipe._id, status: 'available' });
  assert.equal(syncedPieces.length, 3);
  assert.equal(syncedPieces.reduce((sum, item) => sum + item.remainingLength, 0), 15.5);

  // Timber is sold as whole pieces only without cutting piece tracking overhead
  const timberProduct = await Product.create({
    qandalId: qandal._id,
    name: 'Muraale Timber',
    category: 'Timber and Wood',
    condition: 'Cusub',
    shape: 'Kab',
    materialType: 'Muraale',
    unit: 'Xabbo',
    stockUnit: 'Xabbo',
    stockQuantity: 10,
    costPrice: 3,
    sellingPrice: 3.5,
    saleUnits: [{ name: 'Xabbo', fromStock: 1, price: 3.5, minQuantity: 1, step: 1 }],
  });
  const timberSale = await consumeProductStock({ product: timberProduct, qandalId: qandal._id, quantity: 2 });
  assert.equal(timberSale.product.stockQuantity, 8);
  assert.equal(timberSale.movements.length, 0); // No cuttable piece movements for timber
  const timberPieces = await ProductStockPiece.find({ productId: timberProduct._id });
  assert.equal(timberPieces.length, 0); // Timber does not pollute the remaining-length ledger
});
