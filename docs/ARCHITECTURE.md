# Queen of the Crown — Architecture

## 1. Overview

A single Next.js 15 (App Router) application with a clearly layered server:

```
Browser ──► Next.js (React Server Components + Server Actions + REST route handlers)
                │
                ├─ src/middleware.ts        CSP nonce, CSRF origin check, optimistic route gate
                ├─ src/app/**               UI (storefront, account, admin) — thin
                ├─ src/app/**/actions.ts    Server Actions: authenticate → rate-limit → validate → call service
                ├─ src/server/services/**   Business logic (orders, inventory, products, auth…) — framework-agnostic & unit-testable
                ├─ src/server/auth/**       Argon2id, sessions, RBAC, rate limiting
                ├─ src/server/storage/**    Image validation/optimisation + Local / Cloudinary drivers
                ├─ src/server/email/**      Console / Resend drivers + HTML templates
                ├─ src/server/payments/**   Payment provider interface (v1: order request only)
                └─ Prisma ORM ──► PostgreSQL
```

**Why this stack:** it is exactly the preferred stack from the brief (Next.js + React + TypeScript + Tailwind + Motion, PostgreSQL + Prisma, Cloudinary, Resend, Vercel). Next.js server-side code keeps all secrets and business rules on the server, while Server Actions give progressive-enhancement forms with built-in Origin checking. A separate API server is not needed at this scale; the services layer is isolated so it could be moved behind a standalone API later without rewriting logic.

### Versions (pinned, stable)
Next.js 15.5 · React 19.1 · Prisma 6.19 · Tailwind CSS 4.3 · Motion 14 · Zod 4 · @node-rs/argon2 2 · Sharp 0.35 · Vitest 5 · Playwright.

## 2. Folder structure

```
prisma/
  schema.prisma            data model
  migrations/              SQL migrations (incl. CHECK constraints)
  seed.ts, art.ts          demo catalogue + generated placeholder artwork
scripts/create-admin.ts    create/promote an admin or staff account
src/
  middleware.ts
  app/
    (store)/               public storefront (layout with header/footer/cart drawer)
      page.tsx             homepage
      shop/                catalogue + filters
      products/[slug]/     product detail
      cart/ checkout/ order/confirmation/ track/
      login/ register/ forgot-password/ reset-password/ verify-email/
      account/             customer area
      about/ contact/ shipping-returns/ privacy/ terms/ unsubscribe/
      actions.ts           checkout, tracking, newsletter actions
    admin/
      login/               admin sign-in (separate entry point)
      (panel)/             protected admin area (layout enforces requireStaff)
        page.tsx           dashboard
        orders/ products/ inventory/ categories/ customers/ content/ settings/ audit/
        actions.ts         all admin mutations
    api/cart/validate/     REST: server-side cart re-pricing
    media/[...key]/        read-only serving of locally stored uploads
    auth-actions.ts        login/register/reset/logout actions
    sitemap.ts robots.ts not-found.tsx error.tsx layout.tsx globals.css
  components/              ui/ motion/ store/ cart/ admin/
  lib/                     shared (client+server): money, validation, constants, order state machine
  server/                  server-only modules (see above)
tests/
  unit/ integration/ e2e/ helpers/
docs/
```

## 3. Database design

All money is stored as **integer cents (ZAR)**. Full schema: `prisma/schema.prisma`.

| Entity | Purpose / key points |
|---|---|
| `User` | Customers, staff and admins. `role` enum (CUSTOMER, STAFF, ADMIN) drives RBAC. Argon2id `passwordHash`, lockout fields, `disabledAt`. |
| `Session` | Server-side sessions; only SHA-256 of the cookie token is stored. |
| `AuthToken` | Single-use password-reset / email-verification tokens (hashed, expiring). |
| `RateLimitBucket` | Postgres-backed fixed-window rate limiter (works on serverless). |
| `Address` | Saved customer addresses (SA provinces enum). |
| `Category` | Admin-managed collections (slug, image, order, visibility). |
| `Product` | Name, slug, descriptions, texture, origin, status (DRAFT/ACTIVE/ARCHIVED), availability, featured/best-seller flags, SEO fields, denormalised `priceFromCents`. |
| `ProductImage` | Multiple ordered images per product with alt text and storage key. |
| `ProductVariant` | Purchasable SKU: length, colour, bundle size, price, compare-at price, **inventory** (`stockOnHand`, `reserved`, `lowStockThreshold`). |
| `InventoryMovement` | Append-only stock ledger (reason, deltas, resulting levels, actor, order). |
| `Order` | Reference, status, payment status, customer + address **snapshot**, totals, courier/tracking, timestamps. `viewTokenHash` protects the confirmation page. |
| `OrderItem` | **Snapshot** of product name, variant label, SKU, unit price at time of purchase. |
| `OrderStatusHistory` | Timeline (customer-visible notes). |
| `OrderNote` | Internal staff notes (never shown to customers). |
| `Coupon` | Future functionality (schema only). |
| `PaymentTransaction` | Future functionality: provider-verified payments; unique `(provider, providerReference)` for idempotent webhooks. |
| `Testimonial`, `NewsletterSubscriber`, `StoreSettings` | Content & configuration editable in the admin. |
| `AuditLog` | Sensitive admin actions with scrubbed metadata. |

"Customers" are `User` rows with role CUSTOMER plus guest orders (customer details are snapshotted on each order). "Inventory" lives on `ProductVariant` so stock changes are single-row atomic updates. "Roles" are an enum + permission map (`src/server/auth/rbac.ts`) — simpler and safer than a roles table at this scale; it can be promoted to a table later.

**Integrity:** foreign keys with deliberate `onDelete` behaviour (orders keep history via `SetNull`), indexes on every filter/sort column, and PostgreSQL `CHECK` constraints: stock ≥ 0, reserved ≥ 0, reserved ≤ on-hand, prices ≥ 0, quantities > 0, ratings 1–5.

## 4. Inventory & order-confirmation policy

| Event | Effect | Ledger reason |
|---|---|---|
| Order submitted | `reserved += qty` (available drops, on-hand unchanged) | ORDER_RESERVED |
| Order → SHIPPED or DELIVERED | `stockOnHand -= qty`, `reserved -= qty` | ORDER_FULFILLED |
| Order → CANCELLED (before shipping) | `reserved -= qty` | ORDER_RELEASED |
| Admin restock / correction / damage / stock-take | `stockOnHand ± n` (never below `reserved`) | RESTOCK / MANUAL_* / DAMAGED |

`available = stockOnHand − reserved`. Shipped/delivered orders cannot be cancelled (returns are handled with a manual stock increase).

**Overselling is impossible:** reservation is a single conditional SQL statement
`UPDATE … SET reserved = reserved + q WHERE id = $1 AND stockOnHand − reserved >= q`, executed inside the same transaction as the order insert. PostgreSQL row locks serialise competing updates and re-evaluate the `WHERE`, so concurrent checkouts can never exceed stock. Lines are locked in a consistent (sorted) order to prevent deadlocks. Status changes lock the order row (`SELECT … FOR UPDATE`) so double-clicks can't double-apply stock. The DB `CHECK` constraints are a final safety net. All of this is covered by concurrency tests.

## 5. Order lifecycle

`PENDING_CONFIRMATION → CONFIRMED → PROCESSING → READY_FOR_DISPATCH → SHIPPED → DELIVERED`, with `CANCELLED` allowed from any pre-shipping state. Allowed transitions live in `src/lib/order-status.ts` and are enforced server-side.

## 6. Payments (future-ready, not implemented)

`src/server/payments/types.ts` defines `PaymentProvider` (`initiate`, `verifyPayment`, `handleWebhook`, `refund`). v1 registers only `order_request` (no money collected; orders get `paymentStatus = NOT_REQUIRED_YET`). To add PayFast/Paystack/Yoco/Peach/EFT:

1. Implement the interface in `src/server/payments/providers/<name>.ts`.
2. Register it in `src/server/payments/index.ts` and set `PAYMENT_PROVIDER`.
3. Add `src/app/api/payments/<name>/webhook/route.ts` that validates signature + source IP, **re-queries the provider API**, compares the verified amount with `Order.totalCents`, and writes an idempotent `PaymentTransaction`.
4. Only then set `Order.paymentStatus = PAID`. Never trust a browser redirect.

## 7. Design direction

Luxury beauty aesthetic: **onyx & deep plum** backgrounds, **champagne gold** accents (with an AA-contrast "gold-deep" for text), **blush rose** and **ivory** surfaces. Typography pairs **Cormorant Garamond** (display, italic accents) with **Manrope** (UI), self-hosted (no third-party font requests). Motion: hero headline word-reveal, gold "hair strand" SVG paths drawing in, parallax hero image, viewport fade-ins, product image cross-fade + zoom, animated cart badge and slide-in bag, mobile drawer navigation, page transitions, crown loader. All animation honours `prefers-reduced-motion` (MotionConfig `reducedMotion="user"` + CSS fallback). Brand tokens live in `src/app/globals.css` (`@theme`) so the palette can be changed in one place.
