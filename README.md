# 👑 Queen of the Crown — Luxury Hair E-commerce

A complete, secure, mobile-first online store for a South African luxury hair brand — wigs, bundles, closures and frontals — with a full administrative dashboard. Prices are in **ZAR**. **v1 takes order requests only — no online payments** (the architecture is ready for PayFast, Paystack, Yoco, Peach Payments or EFT).

## Features
**Immersive "in-store" experience** — the boutique "doors" open on arrival; weighted smooth scrolling (Lenis); full-screen photographic hero with kinetic type; a pinned "Step inside" section that walks you through an arched doorway into the boutique; a sideways-scrolling "hair wall" with lit shelves and hanging price tags; photos that unveil and drift as you scroll; outlined giant section titles; 3D product tilt with light sheen; magnetic buttons; custom "View" cursor; subtle film grain. Everything respects reduced-motion settings and works without JavaScript. Store photography is uploaded from the admin (see [docs/IMAGE-CREDITS.md](docs/IMAGE-CREDITS.md)).

**Storefront** — animated luxury homepage (hero, categories, featured, best sellers, new arrivals, promo, brand story, testimonials, newsletter) · catalogue with category/texture/length/price/in-stock filters, search, sorting, pagination · product pages with image gallery (swipe, zoom), length/colour/bundle variants, live stock status, related products, structured data · persistent bag (drawer + page) with server-side price & stock re-validation · guest or account checkout with SA address/phone validation and a clear "no payment taken" acknowledgement · confirmation page with order reference · order tracking timeline · customer accounts (register, login, email verification, forgot/reset/change password, order history).

**Admin** (`/admin`) — dashboard (total/pending/in-progress/delivered orders, products, stock, low-stock alerts, recent orders, 14-day order chart, order value clearly separated from revenue received) · products (CRUD, variants, prices, stock, multi-image upload with preview/validation/optimisation, replace/reorder/alt-text/delete images, draft/active/archive, featured & best-seller flags, SEO fields) · categories (CRUD + cover image) · inventory (on-hand/reserved/available, restock & adjustments, low/out-of-stock views, full movement ledger) · orders (search, status filters, status workflow with customer emails, courier tracking, internal notes, history) · customers (registered + guests, order history, disable/enable) · testimonials & newsletter (CSV export) · store settings (delivery fee, free-delivery threshold, contact, hero, announcement, social) · audit log. Roles: **ADMIN** (everything) and **STAFF** (orders & stock).

**Security** — Argon2id, hashed server-side sessions, RBAC on every server action and service, rate limiting + lockout, CSP with nonces, CSRF protection, upload re-encoding, IDOR-safe order access, audit logging. See [docs/SECURITY.md](docs/SECURITY.md).

## Tech stack
Next.js 15.5 (App Router, Server Actions) · React 19 · TypeScript · Tailwind CSS 4 · Motion · PostgreSQL · Prisma 6 · Zod · Sharp · Cloudinary (prod images) · Resend (email) · Vitest · Playwright.
Architecture, data model and design direction: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Run locally
Prerequisites: Node.js ≥ 20.11, PostgreSQL ≥ 14.

```bash
npm install
cp .env.example .env        # then fill in DATABASE_URL, SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run db:deploy           # apply migrations
npm run db:seed             # demo catalogue + first admin (from ADMIN_EMAIL / ADMIN_PASSWORD)
npm run dev                 # http://localhost:3000  ·  admin: http://localhost:3000/admin/login
```

In development, emails (order confirmations, password-reset links) are printed to the terminal (`EMAIL_DRIVER=console`) and uploads are stored in `./storage/uploads`.

## Database
- Schema: `prisma/schema.prisma` · migrations: `prisma/migrations/`
- New migration after editing the schema: `npm run db:migrate -- --name <change>`
- Apply migrations (CI/production): `npm run db:deploy`
- Create/promote an admin: `ADMIN_EMAIL=… ADMIN_PASSWORD=… npm run admin:create` (add `-- --role=STAFF` for staff)

## Tests
```bash
npm test                 # unit + integration (uses an isolated database named *test*, see tests/helpers/setup-env.ts)
npm run test:e2e         # builds the app, runs it in production mode on :3100 against database "qotc_e2e",
                         # and drives desktop, iPhone, Pixel and iPad browsers; screenshots in tests/e2e/screenshots
npm run typecheck && npm run lint
```
Set `TEST_DATABASE_URL` / `E2E_DATABASE_URL` to point at other databases (names must contain `test` / `e2e`; the runner refuses otherwise).

## Deploy
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (Vercel + managed Postgres + Cloudinary + Resend, domain, environment variables, migrations, backups).

## Business notes for the owner
- **Ordering policy:** stock is *reserved* when a customer submits an order, *deducted* when you mark it Shipped/Delivered, and *released* if you cancel it. Customers can never order more than is available.
- **Order value ≠ revenue:** the dashboard shows the value of order requests; money is only "received" once you collect payment offline. Online payments can be added later without rebuilding the store.
- Replace the demo product artwork and sample testimonials with your own photography and genuine reviews, and have the legal pages reviewed before launch.
