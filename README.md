# Paws & Feasts

Paws & Feasts is being migrated from a browser-only retail demo into a deployable e-commerce application.

## Current stack

- Next.js App Router and React
- TypeScript
- PostgreSQL using the `pg` driver
- Vercel deployment
- Vercel Blob planned for product images (server-authorized uploads only)

## Local development

Requirements: Node.js 20.9+ and PostgreSQL 15+ (or a hosted PostgreSQL-compatible service).

```bash
npm install
cp .env.example .env.local
```

Set `DATABASE_URL` in `.env.local`, then apply the initial schema using your PostgreSQL client:

```bash
psql "$DATABASE_URL" -f database/migrations/001_initial_schema.sql
psql "$DATABASE_URL" -f database/migrations/002_auth_security.sql
psql "$DATABASE_URL" -f database/migrations/003_order_indexes.sql
```

Start the app:

```bash
npm run dev
```

Open http://localhost:3000.

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (server-side only) |
| `AUTH_SECRET` | Secret for signed sessions; required when authentication is enabled |
| `SHIPPING_FEE_PHP` | Store-configured flat shipping fee in PHP; required to place orders |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token; required when protected image uploads are enabled |
| `NEXT_PUBLIC_APP_URL` | Public application URL |

Never commit `.env`, `.env.local`, database passwords, session secrets, or provider tokens.

## Database

The initial migration creates customers, addresses, products, orders, order items, inventory movements, invoices, and audit logs. Monetary values use PostgreSQL `NUMERIC(12,2)`; do not use JavaScript floating-point arithmetic as the source of truth for order totals.

## Existing storefront reference

The original single-page prototype is retained at `/legacy-storefront.html` in the public assets for comparison while features are migrated. The original root `index.html` is also retained unchanged.

## Implementation status

### Foundation included
- Next.js application structure and Vercel-compatible Node.js routes
- PostgreSQL connection pool
- Database health endpoint
- Read-only product catalogue endpoint
- Initial PostgreSQL schema
- Storefront shell and product listing connected to the API
- Original HTML prototype retained

### Implemented on the feature branch
- Customer registration/login with hashed passwords and signed HTTP-only sessions
- Database-backed customer/admin authorization
- Admin product creation and inventory listing
- Authenticated COD checkout with transactional stock reservation
- Customer order history and admin order monitoring
- Audited order status updates and transactional stock restoration on eligible cancellation
- GitHub Actions lint/build workflow

### Still outstanding before production
- PayMongo/GCash/card payment creation and signed webhook verification
- Protected Vercel Blob image uploads
- Courier integration and destination-specific shipping rates/coverage
- Automated order notifications and BIR-compliant invoice workflow
- Automated end-to-end tests, backups, monitoring and security review

Do not treat the current branch as production-ready until CI passes and these remaining operational requirements are implemented.

## Deployment to Vercel

1. Import this GitHub repository into Vercel.
2. Add `DATABASE_URL` and `NEXT_PUBLIC_APP_URL` to the Vercel project environment variables.
3. Apply database migrations to the production PostgreSQL database.
4. Deploy and verify `/api/health`.
5. Configure Vercel Blob only when the protected upload endpoint is implemented.

## Original project

The original prototype included catalogue browsing, cart interactions, a checkout mock-up, customer/admin demo screens, inventory and reporting UI. Its original file remains in the repository while those capabilities are moved to secure server-backed workflows.


## Authentication and administrator access

Apply all three database migrations, in order:

```bash
psql "$DATABASE_URL" -f database/migrations/001_initial_schema.sql
psql "$DATABASE_URL" -f database/migrations/002_auth_security.sql
psql "$DATABASE_URL" -f database/migrations/003_order_indexes.sql
```

Set `AUTH_SECRET` to a unique random value of at least 32 characters. For example, generate one locally with `openssl rand -base64 48`. Do not paste the secret into GitHub or chat.

Customers can be registered through `POST /api/auth/register`; passwords must be at least 12 characters. Sessions are stored in HTTP-only, SameSite=Lax cookies and are checked against the current database account and role.

To promote your own registered account to administrator, first register through the application, then run this SQL using your database console, replacing the email:

```sql
UPDATE customers
SET role = 'admin', updated_at = NOW()
WHERE email = 'your-admin-email@example.com';
```

The role is deliberately not accepted from the public registration request. Keep administrator access limited to trusted staff. The admin dashboard is available at `/admin`; it supports sign-in, product creation, product listing, order monitoring, and controlled order/payment status updates. Product and order inventory changes are recorded transactionally.

Login throttling currently uses database records per email and client IP. Periodically prune old rows using the cleanup statement in migration 002. Before public launch, test rate limits behind your actual hosting proxy and add monitoring/alerting.

The current checkout supports Cash on Delivery only. Online payment processing, verified payment webhooks, protected image uploads, courier rates, and end-to-end tests remain outstanding.


## Current checkout and order operations

The storefront cart now supports customer registration/sign-in and authenticated Cash on Delivery checkout. The order API calculates product prices from PostgreSQL, locks product rows during checkout, verifies available stock, creates the order and line items, decrements stock, writes inventory movements, and records an audit event in one database transaction.

Before accepting orders, set `SHIPPING_FEE_PHP` in the environment. This is currently a single flat fee for every destination. Set it to `0` only if delivery is genuinely free. The checkout captures Region, Province, City/Municipality, Barangay, street address, postal code, recipient and phone; actual courier coverage and delivery pricing are not integrated.

Customers must sign in to place an order. Their order history is available through `GET /api/orders`. Administrators can review orders at `/admin` and update fulfilment status through an enforced status progression. Cancelling an eligible, unshipped order restores its reserved stock and records the inventory movement in the same transaction. COD payment can be marked paid by an administrator after cash is actually collected. Non-COD payment confirmation is intentionally blocked until verified provider webhooks exist.

**Not production-ready:** no PayMongo/GCash/card gateway, courier API, shipping-zone calculation, automated order email/SMS, cancellation/refund stock-restoration workflow, or BIR-compliant invoice issuance is implemented. Do not advertise online payments or guaranteed nationwide delivery yet.
