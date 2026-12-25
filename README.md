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

### Not yet production-enabled
- Customer registration and secure login
- Admin role authorization and dashboard operations
- Transactional checkout and stock reservation
- PayMongo payment creation and signed webhook verification
- Authorized Vercel Blob uploads
- Shipping-rate and courier integration
- Automated tests, backups, monitoring, and production security review

Do not accept real customer orders or payments until these items are implemented and tested. No demo credentials are provided.

## Deployment to Vercel

1. Import this GitHub repository into Vercel.
2. Add `DATABASE_URL` and `NEXT_PUBLIC_APP_URL` to the Vercel project environment variables.
3. Apply database migrations to the production PostgreSQL database.
4. Deploy and verify `/api/health`.
5. Configure Vercel Blob only when the protected upload endpoint is implemented.

## Original project

The original prototype included catalogue browsing, cart interactions, a checkout mock-up, customer/admin demo screens, inventory and reporting UI. Its original file remains in the repository while those capabilities are moved to secure server-backed workflows.


## Authentication and administrator access

Apply both database migrations, in order:

```bash
psql "$DATABASE_URL" -f database/migrations/001_initial_schema.sql
psql "$DATABASE_URL" -f database/migrations/002_auth_security.sql
```

Set `AUTH_SECRET` to a unique random value of at least 32 characters. For example, generate one locally with `openssl rand -base64 48`. Do not paste the secret into GitHub or chat.

Customers can be registered through `POST /api/auth/register`; passwords must be at least 12 characters. Sessions are stored in HTTP-only, SameSite=Lax cookies and are checked against the current database account and role.

To promote your own registered account to administrator, first register through the application, then run this SQL using your database console, replacing the email:

```sql
UPDATE customers
SET role = 'admin', updated_at = NOW()
WHERE email = 'your-admin-email@example.com';
```

The role is deliberately not accepted from the public registration request. Keep administrator access limited to trusted staff. The admin dashboard is available at `/admin`; it currently supports sign-in, product creation, and product listing. Product creation writes an inventory movement and audit record in the same database transaction.

Login throttling currently uses database records per email and client IP. Periodically prune old rows using the cleanup statement in migration 002. Before public launch, test rate limits behind your actual hosting proxy and add monitoring/alerting.

**Important:** The current checkout is not a live order/payment flow. PayMongo checkout, signed payment webhooks, order stock reservation, customer order history, image upload, shipping rules, and comprehensive automated tests remain outstanding.
