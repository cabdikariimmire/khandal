# QANDAL Website API Contract

Base URL: `http://<khandal-host>:5000`

The PHP website is a separate application. It must call these HTTP endpoints and must not call the internal product, sales, debt, or user routes directly.

## Authentication

- `GET /api/website/catalog` and `POST /api/website/orders` are public endpoints. No bearer token is sent.
- Order-management endpoints require `Authorization: Bearer <Khandal JWT>`.
- The token must belong to an active Qandal user. The API derives the tenant from the token; a client cannot choose another tenant for private endpoints.
- Listing/reading requires the `sales` module and the normal sales read permission.
- Approving/rejecting requires the `sales` module and Qandal-admin or sales-write permission (`sales` or `sales_create`).

All requests and responses are JSON. Money is represented as a decimal number in USD. Payment status values are exactly `paid`, `partial`, and `debt`.

## Public catalog

### `GET /api/website/catalog`

Optional query parameter:

- `qandal`: a Qandal `_id` or its lowercase `code`.

Success `200`:

```json
{
  "success": true,
  "qandals": [{
    "id": "...",
    "code": "somali",
    "name": "Somali Khandal",
    "ownerName": "",
    "phone": "",
    "address": ""
  }],
  "products": [{
    "id": "...",
    "qandalId": "...",
    "name": "Shamiito",
    "category": "Shamiito",
    "unit": "Kg",
    "variantName": "Cusub",
    "condition": "Cusub",
    "shape": "",
    "stockUnit": "Kg",
    "stockQuantity": 100,
    "saleUnits": [{
      "name": "Kg",
      "fromStock": 1,
      "price": 0.35,
      "minQuantity": 1,
      "step": 1
    }],
    "sellByAmount": false,
    "amountStep": 0.25,
    "description": ""
  }]
}
```

Only products with current stock greater than zero and products belonging to active Qandals are returned. Cost price, alert quantity, user records, debts, payment history, and internal fields are never returned.

Errors: `404` for a requested missing/suspended Qandal; `500` for an internal catalog error.

## Public order submission

### `POST /api/website/orders`

Request:

```json
{
  "qandalCode": "somali",
  "customerName": "Ahmed Ali",
  "customerPhone": "+252...",
  "deliveryMethod": "delivery",
  "deliveryAddress": "Hodan, Muqdisho",
  "customerNote": "Fadlan wac markaad soo dhowdahay",
  "items": [{
    "productId": "...",
    "saleUnit": "Kg",
    "quantity": 5
  }]
}
```

Use either `qandalId` or `qandalCode`. `deliveryMethod` is exactly `delivery` or `pickup`; `deliveryAddress` is required for delivery. Each item must contain a product ID and a valid sale unit/quantity. For products configured as amount sales, send `amount` instead of quantity, for example `{ "productId": "...", "saleUnit": "Xabbo", "amount": 0.25 }`.

The server resolves the Qandal, product ownership, sale unit, price, conversion, minimum, and step. Website-submitted prices are ignored. Submission creates a `pending` order only; it does not create a Sale, Customer, Debt, or stock change.

Success `201`:

```json
{
  "success": true,
  "message": "...",
  "data": {
    "orderId": "...",
    "orderNumber": "WEB-12345678-ABCD",
    "status": "pending",
    "totalAmount": 1.75
  }
}
```

Errors: `400` for invalid fields/products/units/quantities; `404` for a missing or suspended Qandal; `500` for an internal error.

## Authenticated order management

### `GET /api/website/orders?status=pending`

`status` is optional and may be `pending`, `processing`, `approved`, or `rejected`. The response is scoped to the authenticated user's Qandal.

Success `200`:

```json
{ "success": true, "count": 1, "data": [{
  "_id": "...",
  "orderNumber": "WEB-12345678-ABCD",
  "qandalId": "...",
  "customerName": "Ahmed Ali",
  "customerPhone": "+252...",
  "deliveryMethod": "delivery",
  "deliveryAddress": "Hodan, Muqdisho",
  "customerNote": "",
  "items": [],
  "totalAmount": 1.75,
  "status": "pending",
  "paymentStatus": "debt",
  "amountPaid": 0,
  "saleId": null,
  "adminNote": "",
  "processedAt": null,
  "createdAt": "2026-10-27T00:00:00.000Z"
}] }
```

### `GET /api/website/orders/:id`

Returns one order only when its `qandalId` matches the authenticated user's tenant. Success `200`; `404` when it does not exist in that tenant.

### `POST /api/website/orders/:id/reject`

Request: `{ "adminNote": "Stock ma hayo" }` (optional). Only `pending` orders can be rejected. It does not change stock or create financial records. Success `200`; `404` not found; `409` already processed.

### `POST /api/website/orders/:id/approve`

Request:

```json
{
  "amountPaid": 10,
  "paymentNote": "Kaash",
  "dueDate": "2026-11-05"
}
```

`amountPaid` is required and must be between zero and the server-calculated current total. The server re-reads prices and stock, checks every product's tenant, atomically decrements each stock line, creates exactly one compatible Sale, creates/updates a Customer and Debt when the balance is non-zero, and marks the order `approved` with its `saleId`.

Payment status is calculated as:

- `paid`: `amountPaid == totalAmount`
- `partial`: `0 < amountPaid < totalAmount`
- `debt`: `amountPaid == 0`

Success `200` returns `orderId`, `orderNumber`, `saleId`, `invoiceNumber`, `totalAmount`, `amountPaid`, `debtAmount`, and `paymentStatus`.

Errors: `400` invalid payment/due date; `404` missing tenant-scoped order; `409` already processing/processed, changed price, missing product, or insufficient stock; `500` unexpected failure.

## Safety and consistency rules

- Public catalog and order submission never expose internal cost or customer-financial data.
- All authenticated reads and writes filter by `req.user.qandalId`.
- Approval claims a pending order as `processing` before work, preventing concurrent duplicate approval. Stale processing claims older than ten minutes are returned to pending.
- Stock decrements use conditional atomic updates (`stockQuantity >= requested`) and compensation restores earlier decrements if a later record operation fails. A replica-set deployment may wrap the same workflow in a MongoDB transaction.
- Rejected and pending orders never deduct stock.
