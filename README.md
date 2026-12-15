# Paws & Feasts

A single-page pet food storefront and retail-management interface built with HTML, CSS, and vanilla JavaScript.

## Current demo features

- Product catalogue for dogs, cats, and birds
- Category filtering and live product search
- Shopping cart with stock-aware quantity controls
- Customer registration and sign-in flow
- Checkout interface with Visa and GCash presentation
- Admin product and inventory management
- Manual sales, invoices, and basic revenue/cost/profit reporting
- Currency display setting

## Run locally

No build step is required. Open `index.html` in a modern browser, or serve the repository with any static web server.

## Important: prototype limitations

This repository is a front-end demonstration, **not a production-ready e-commerce system**.

- Application data is held in browser memory and is reset when the page reloads.
- Customer and administrator authentication are client-side demonstrations, not secure authentication.
- The payment flow is simulated. It does not process or verify real card or GCash payments.
- Do not enter real passwords, payment-card details, or personal customer information.
- Product, stock, invoice, and financial values are not protected by a trusted server.

## Production roadmap

Before accepting real orders or payments, the application needs:

1. A backend and PostgreSQL database (for example, Supabase).
2. Server-managed authentication, role-based access control, and row-level security.
3. Server-side price and stock validation, transactional order creation, and audit logs.
4. A real payment provider with verified server-side webhooks; never collect raw card data in this page.
5. Persistent product images in managed object storage.
6. Automated tests, input/output sanitization, monitoring, backups, and deployment configuration.

## Project structure

```
.
├── index.html
└── README.md
```

## License

No license has been specified. All rights remain with the repository owner unless a license is added.
