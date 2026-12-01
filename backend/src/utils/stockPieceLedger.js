const Product = require('../models/Product');
const ProductStockPiece = require('../models/ProductStockPiece');
const { isPipeProduct } = require('./inventoryRules');

const EPSILON = 0.000001;

const roundLength = (value, places = 6) => {
  const factor = 10 ** places;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
};

// Only pipes are cuttable. Timber (and every other category) is sold by
// whole units, so legacy tracking flags on non-pipe products are ignored and
// their stock is handled purely through Product.stockQuantity.
const isPieceTracked = (product) => (
  isPipeProduct(product || {})
  && (
    product?.stockTracking === 'remaining_ledger'
    || product?.stockTracking === 'piece_length'
    || product?.offcutPolicy === 'track_remaining'
  )
);

const positiveNumber = (value) => Number.isFinite(Number(value)) && Number(value) > EPSILON;

const makePieceCode = (productId) => `PIECE-${String(productId).slice(-6)}-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

const normalizePieceLengths = ({ pieceLengths, pieceLength, pieceCount, totalLength }) => {
  if (Array.isArray(pieceLengths) && pieceLengths.length > 0) {
    return pieceLengths.map((value) => roundLength(value));
  }

  const length = roundLength(pieceLength);
  const count = Math.max(0, Math.floor(Number(pieceCount) || 0));
  if (positiveNumber(length) && count > 0) return Array.from({ length: count }, () => length);

  const total = roundLength(totalLength);
  if (positiveNumber(total) && positiveNumber(length) && total > length + EPSILON) {
    const fullCount = Math.floor((total + EPSILON) / length);
    const pieces = Array.from({ length: fullCount }, () => length);
    const remainder = roundLength(total - fullCount * length);
    if (positiveNumber(remainder)) pieces.push(remainder);
    return pieces;
  }

  if (positiveNumber(total)) return [total];
  return [];
};

const ensureLegacyPiece = async (product, qandalId, expectedStockQuantity) => {
  if (!isPieceTracked(product)) return [];
  const existing = await ProductStockPiece.countDocuments({ qandalId, productId: product._id });
  const targetStock = roundLength(expectedStockQuantity !== undefined ? expectedStockQuantity : product.stockQuantity);
  if (existing > 0 || !positiveNumber(targetStock)) return [];

  const lengths = normalizePieceLengths({
    pieceLength: product.pieceLength || product.dimensions?.length,
    totalLength: targetStock,
  });
  if (lengths.length === 0) return [];

  const pieces = [];
  for (let index = 0; index < lengths.length; index += 1) {
    const pieceLength = lengths[index];
    if (!positiveNumber(pieceLength)) continue;
    const pieceCode = index === 0 ? `LEGACY-${product._id}` : `LEGACY-${product._id}-${index + 1}`;
    const piece = await ProductStockPiece.findOneAndUpdate(
      { qandalId, productId: product._id, pieceCode },
      {
        $setOnInsert: {
          qandalId,
          productId: product._id,
          pieceCode,
          originalLength: pieceLength,
          remainingLength: pieceLength,
          stockUnit: product.stockUnit || product.unit || 'Meter',
          status: 'available',
          cutHistory: [{ movementType: 'receive', sourcePieceCode: pieceCode, beforeLength: 0, length: pieceLength, remainingLength: pieceLength }],
        },
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    if (piece) pieces.push(piece);
  }
  return pieces;
};

const receiveStockPieces = async ({ product, qandalId, pieceLengths, pieceLength, pieceCount, totalLength, createdBy }) => {
  if (!isPieceTracked(product)) return [];
  const lengths = normalizePieceLengths({
    pieceLengths,
    pieceLength: pieceLength || product.pieceLength || product.dimensions?.length,
    pieceCount,
    totalLength,
  });
  if (lengths.some((length) => !positiveNumber(length))) {
    const error = new Error('Dherer kasta oo stock-piece ah waa inuu ka weyn yahay eber.');
    error.statusCode = 400;
    throw error;
  }
  if (lengths.length === 0) return [];

  const pieces = await ProductStockPiece.insertMany(lengths.map((length) => {
    const pieceCode = makePieceCode(product._id);
    return {
      qandalId,
      productId: product._id,
      pieceCode,
      originalLength: length,
      remainingLength: length,
      stockUnit: product.stockUnit || product.unit || 'Meter',
      status: 'available',
      cutHistory: [{
        movementType: 'receive',
        sourcePieceCode: pieceCode,
        beforeLength: 0,
        length,
        remainingLength: length,
        createdBy: createdBy || null,
      }],
    };
  }));
  return pieces;
};

const syncProductStockPieces = async ({ product, qandalId, pieceLengths, createdBy }) => {
  if (!isPieceTracked(product)) return [];
  const availablePieces = await ProductStockPiece.find({
    qandalId,
    productId: product._id,
    status: 'available',
    remainingLength: { $gt: EPSILON },
  });
  const availableSum = roundLength(availablePieces.reduce((sum, item) => sum + Number(item.remainingLength || 0), 0));
  const targetStock = roundLength(product.stockQuantity);
  if (!positiveNumber(targetStock)) return availablePieces;

  if (availablePieces.length === 0 && Array.isArray(pieceLengths) && pieceLengths.length > 0) {
    return receiveStockPieces({ product, qandalId, pieceLengths, createdBy });
  }

  const untrackedDelta = roundLength(targetStock - availableSum);
  if (untrackedDelta > EPSILON) {
    const created = await receiveStockPieces({
      product,
      qandalId,
      pieceLength: product.pieceLength || product.dimensions?.length,
      totalLength: untrackedDelta,
      createdBy,
    });
    return [...availablePieces, ...created];
  }
  return availablePieces;
};

const consumeProductStock = async ({
  product,
  qandalId,
  quantity,
  movementType = 'sale',
  referenceId = null,
  referenceType = '',
  pieceId = null,
  createdBy = null,
}) => {
  const amount = roundLength(quantity);
  if (!positiveNumber(amount)) {
    const error = new Error('Tirada stock-ga la isticmaalayo waa inay ka weyn tahay eber.');
    error.statusCode = 400;
    throw error;
  }

  const updatedProduct = await Product.findOneAndUpdate(
    { _id: product._id, qandalId, stockQuantity: { $gte: roundLength(amount - EPSILON) } },
    { $inc: { stockQuantity: -amount } },
    { returnDocument: 'after' }
  );
  if (!updatedProduct) {
    const error = new Error(`Stock-ga alaabta '${product.name}' kuma filna ama wuu is beddelay.`);
    error.statusCode = 400;
    throw error;
  }

  if (updatedProduct.stockQuantity !== 0 && Math.abs(updatedProduct.stockQuantity) <= EPSILON) {
    await Product.updateOne({ _id: product._id, qandalId, stockQuantity: { $lte: EPSILON } }, { $set: { stockQuantity: 0 } });
    updatedProduct.stockQuantity = 0;
  } else {
    updatedProduct.stockQuantity = roundLength(Math.max(0, updatedProduct.stockQuantity));
  }

  if (!isPieceTracked(product)) return { product: updatedProduct, movements: [] };

  let remaining = amount;
  const movements = [];
  const preDeductionStock = roundLength(Number(updatedProduct.stockQuantity) + amount);
  try {
    await ensureLegacyPiece(product, qandalId, preDeductionStock);

    while (remaining > EPSILON) {
      const filter = {
        qandalId,
        productId: product._id,
        status: 'available',
        remainingLength: { $gt: EPSILON },
      };
      if (pieceId && movements.length === 0) {
        filter._id = pieceId;
      }

      const candidate = await ProductStockPiece.findOne(filter).sort({ remainingLength: 1, createdAt: 1, _id: 1 });

      if (!candidate) throw Object.assign(new Error(`Piece stock-ga ee ${product.name} kuma filna.`), { statusCode: 400 });
      const currentRemaining = roundLength(candidate.remainingLength);
      const take = roundLength(Math.min(remaining, currentRemaining));
      const nextRemaining = roundLength(Math.max(0, currentRemaining - take));
      const finalRemaining = nextRemaining <= EPSILON ? 0 : nextRemaining;
      const nextStatus = finalRemaining === 0 ? 'consumed' : 'available';

      const updatedPiece = await ProductStockPiece.findOneAndUpdate(
        {
          _id: candidate._id,
          qandalId,
          status: 'available',
          remainingLength: candidate.remainingLength,
        },
        {
          $set: {
            remainingLength: finalRemaining,
            status: nextStatus,
          },
          $push: {
            cutHistory: {
              movementType,
              sourcePieceId: candidate._id,
              sourcePieceCode: candidate.pieceCode,
              beforeLength: currentRemaining,
              length: take,
              remainingLength: finalRemaining,
              referenceId,
              referenceType: referenceType || movementType,
              createdBy,
            },
          },
        },
        { returnDocument: 'after' }
      );
      if (!updatedPiece) continue;

      movements.push({
        pieceId: updatedPiece._id,
        sourcePieceId: updatedPiece._id,
        pieceCode: updatedPiece.pieceCode,
        beforeLength: currentRemaining,
        length: take,
        remainingLength: finalRemaining,
      });
      remaining = roundLength(remaining - take);
    }
  } catch (error) {
    await restoreProductStock({ productId: product._id, qandalId, quantity: amount, movements });
    throw error;
  }

  return { product: updatedProduct, movements };
};

const restoreProductStock = async ({ productId, qandalId, quantity, movements = [] }) => {
  await Product.updateOne({ _id: productId, qandalId }, { $inc: { stockQuantity: roundLength(quantity) } });
  for (const movement of [...movements].reverse()) {
    const currentPiece = await ProductStockPiece.findOne({ _id: movement.pieceId, qandalId, productId });
    if (!currentPiece) continue;
    const beforeLength = roundLength(currentPiece.remainingLength || 0);
    const restoredLength = roundLength(movement.length);
    const nextRemaining = roundLength(beforeLength + restoredLength);
    await ProductStockPiece.updateOne(
      { _id: movement.pieceId, qandalId, productId },
      {
        $set: {
          remainingLength: nextRemaining,
          status: 'available',
        },
        $push: {
          cutHistory: {
            movementType: 'restore',
            sourcePieceId: currentPiece._id,
            sourcePieceCode: currentPiece.pieceCode,
            beforeLength,
            length: restoredLength,
            remainingLength: nextRemaining,
            referenceType: 'rollback',
          },
        },
      }
    );
  }
};

const getProductStockPieces = async ({ productId, qandalId }) => ProductStockPiece.find({ productId, qandalId }).sort({ status: 1, remainingLength: -1, createdAt: 1 });

module.exports = {
  roundLength,
  isPieceTracked,
  normalizePieceLengths,
  ensureLegacyPiece,
  receiveStockPieces,
  syncProductStockPieces,
  consumeProductStock,
  restoreProductStock,
  getProductStockPieces,
};
