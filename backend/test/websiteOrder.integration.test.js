const test = require('node:test');
const assert = require('node:assert/strict');
const { newId } = require('../src/config/mysqlEngine');
const connectDB = require('../src/config/db');
const Qandal = require('../src/models/Qandal');
const Product = require('../src/models/Product');
const WebsiteOrder = require('../src/models/WebsiteOrder');
const Sale = require('../src/models/Sale');
const Debt = require('../src/models/Debt');
const websiteOrderController = require('../src/controllers/websiteOrderController');

const testDbName = process.env.MYSQL_TEST_DATABASE || 'khandal_website_api_test';

const invoke = async (handler, req) => {
  let statusCode = 200;
  return new Promise((resolve) => {
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        resolve({ statusCode, payload });
        return this;
      },
    };
    Promise.resolve(handler(req, res)).catch((error) => resolve({ statusCode: 500, payload: { error } }));
  });
};

test('website catalog and order lifecycle keep tenant and stock boundaries', async (t) => {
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

  const qandal = await Qandal.create({ name: 'API Test Qandal', code: 'api-test-qandal', status: 'active' });
  const otherQandal = await Qandal.create({ name: 'Other Test Qandal', code: 'other-test-qandal', status: 'active' });
  const suspended = await Qandal.create({ name: 'Suspended Test Qandal', code: 'suspended-test-qandal', status: 'suspended' });
  const product = await Product.create({
    qandalId: qandal._id,
    name: 'Test Shamiito',
    category: 'Shamiito',
    unit: 'Kg',
    stockUnit: 'Kg',
    costPrice: 1,
    sellingPrice: 2,
    stockQuantity: 5,
    saleUnits: [{ name: 'Kg', fromStock: 1, price: 2, minQuantity: 1, step: 1 }],
  });
  const otherProduct = await Product.create({
    qandalId: otherQandal._id,
    name: 'Other Product',
    unit: 'Xabbo',
    sellingPrice: 3,
    stockQuantity: 2,
  });

  const catalog = await invoke(websiteOrderController.getPublicCatalog, { query: { qandal: qandal.code } });
  assert.equal(catalog.statusCode, 200);
  assert.equal(catalog.payload.products.length, 1);
  assert.equal(Object.prototype.hasOwnProperty.call(catalog.payload.products[0], 'costPrice'), false);

  const suspendedCatalog = await invoke(websiteOrderController.getPublicCatalog, { query: { qandal: suspended.code } });
  assert.equal(suspendedCatalog.statusCode, 404);

  const created = await invoke(websiteOrderController.createWebsiteOrder, {
    body: {
      qandalCode: qandal.code,
      customerName: 'Test Customer',
      customerPhone: '+252900000000',
      deliveryMethod: 'pickup',
      items: [{ productId: product._id.toString(), saleUnit: 'Kg', quantity: 2 }],
    },
  });
  assert.equal(created.statusCode, 201);
  const orderId = created.payload.data.orderId;
  assert.equal((await Product.findById(product._id)).stockQuantity, 5);

  const ownOrders = await invoke(websiteOrderController.listWebsiteOrders, { user: { qandalId: qandal._id }, query: {} });
  assert.equal(ownOrders.statusCode, 200);
  assert.equal(ownOrders.payload.count, 1);
  assert.equal(ownOrders.payload.data[0].status, 'pending');

  const otherOrder = await WebsiteOrder.create({
    orderNumber: 'WEB-OTHER-TEST',
    qandalId: otherQandal._id,
    customerName: 'Other Customer',
    customerPhone: '+252911111111',
    deliveryMethod: 'pickup',
    items: [{ productId: otherProduct._id, productName: otherProduct.name, unit: 'Xabbo', saleUnit: 'Xabbo', quantity: 1, unitPrice: 3, subtotal: 3 }],
    totalAmount: 3,
  });
  const crossTenant = await invoke(websiteOrderController.getWebsiteOrder, { params: { id: otherOrder._id }, user: { qandalId: qandal._id } });
  assert.equal(crossTenant.statusCode, 404);

  const approved = await invoke(websiteOrderController.approveWebsiteOrder, {
    params: { id: orderId },
    user: { _id: newId(), qandalId: qandal._id, fullName: 'API Test Admin' },
    body: { amountPaid: 0, paymentNote: 'Test debt' },
  });
  assert.equal(approved.statusCode, 200);
  assert.equal(approved.payload.data.paymentStatus, 'debt');
  assert.equal((await Product.findById(product._id)).stockQuantity, 3);
  assert.equal(await Sale.countDocuments({ qandalId: qandal._id }), 1);
  assert.equal(await Debt.countDocuments({ qandalId: qandal._id }), 1);

  const publicReceipt = await invoke(websiteOrderController.getPublicOrderStatus, {
    params: { reference: created.payload.data.orderNumber },
  });
  assert.equal(publicReceipt.statusCode, 200);
  assert.equal(publicReceipt.payload.data.status, 'approved');
  assert.equal(publicReceipt.payload.data.items.length, 1);
  assert.equal(publicReceipt.payload.data.customerName, 'Test Customer');

  const repeated = await invoke(websiteOrderController.approveWebsiteOrder, {
    params: { id: orderId },
    user: { _id: newId(), qandalId: qandal._id, fullName: 'API Test Admin' },
    body: { amountPaid: 0 },
  });
  assert.equal(repeated.statusCode, 409);
  assert.equal(await Sale.countDocuments({ qandalId: qandal._id }), 1);
  assert.equal((await Product.findById(product._id)).stockQuantity, 3);
});
