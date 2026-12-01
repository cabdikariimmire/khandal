QANDAL Website <-> Khandal API patch (initial API layer)

Files:
- server.js (includes app.use('/api/website', ...))
- src/models/WebsiteOrder.js
- src/controllers/websiteOrderController.js
- src/routes/websiteOrderRoutes.js

Install into the EXISTING Khandal backend:
1. Stop the backend server.
2. Back up your current server.js.
3. Copy WebsiteOrder.js into backend/src/models/
4. Copy websiteOrderController.js into backend/src/controllers/
5. Copy websiteOrderRoutes.js into backend/src/routes/
6. Add this line to backend/server.js alongside the other routes:
   app.use('/api/website', require('./src/routes/websiteOrderRoutes'));
   Do not overwrite your server.js with the included example unless it is the exact same version; adding the one route line is safer.
7. Restart the backend.

Local API URLs (assuming backend port 5000):
GET  http://localhost:5000/api/website/catalog
GET  http://localhost:5000/api/website/catalog?qandal=<qandal-code>
POST http://localhost:5000/api/website/orders
GET  http://localhost:5000/api/website/orders?status=pending   (Bearer token required)
POST http://localhost:5000/api/website/orders/<orderId>/approve (Bearer token required)
POST http://localhost:5000/api/website/orders/<orderId>/reject  (Bearer token required)

Example public order body:
{
  "qandalCode": "qandal-code",
  "customerName": "Customer Name",
  "customerPhone": "0612345678",
  "deliveryMethod": "pickup",
  "items": [{"productId":"PRODUCT_MONGODB_ID","quantity":2,"saleUnit":"Xabbo"}]
}
For delivery, include deliveryAddress. Do not send or trust price/amountPaid from the public website.

Approve body (admin token required):
{
  "amountPaid": 20,
  "paymentNote": "Customer and qandal agreed; partial payment"
}
amountPaid=total -> paid; amountPaid between 0 and total -> partial; amountPaid=0 -> debt.

Notes:
- Public catalog excludes costPrice and alertQuantity.
- The website order endpoint calculates prices on the server; approval recalculates and rejects if prices changed.
- Approval is tenant-scoped and only pending orders can be processed once.
- Stock is atomically decremented per product, with best-effort rollback if approval fails.
- This patch adds backend APIs only. It does not yet add the Website Orders UI into QandalDashboard.jsx or wire the PHP storefront provider to these endpoints.
- Test against a backup/staging database first. For robust multi-document atomicity, production MongoDB should run as a replica set and the approval workflow should be upgraded to a transaction.
