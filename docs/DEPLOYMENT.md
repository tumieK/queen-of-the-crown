# Deployment & maintenance

Recommended production setup: **Vercel** (hosting) + **managed PostgreSQL** (Neon, Supabase, Vercel Postgres, AWS RDS…) + **Cloudinary** (images) + **Resend** (email). Choose an EU or South Africa–adjacent region (e.g. `eu-west`, `af-south-1` where available) close to your customers.

## 1. Create the services
1. **PostgreSQL** — create a database and copy its connection string (with `sslmode=require`). If your provider uses a pooler (PgBouncer), use the *pooled* URL for `DATABASE_URL` and run migrations with the direct URL.
2. **Cloudinary** — create an account; copy cloud name, API key, API secret.
3. **Resend** — create an account, verify your sending domain (DNS records), create an API key.
4. **Domain** — e.g. `queenofthecrown.co.za` (registered via any .co.za registrar).

## 2. Environment variables (Vercel → Project → Settings → Environment Variables)

| Variable | Example | Notes |
|---|---|---|
| `DATABASE_URL` | `postgresql://…?sslmode=require` | secret |
| `APP_URL` | `https://queenofthecrown.co.za` | used in emails, sitemap, OG |
| `SESSION_SECRET` | 48+ random chars | `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `STORAGE_DRIVER` | `cloudinary` | **required on Vercel** (its filesystem is read-only/ephemeral) |
| `CLOUDINARY_CLOUD_NAME` / `_API_KEY` / `_API_SECRET` | | secret |
| `EMAIL_DRIVER` | `resend` | |
| `RESEND_API_KEY` | | secret |
| `EMAIL_FROM` | `Queen of the Crown <orders@queenofthecrown.co.za>` | must be a verified domain |
| `ADMIN_NOTIFICATION_EMAIL` | `owner@…` | also editable in Admin → Settings |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | `G-XXXXXXX` | optional |
| `NEXT_PUBLIC_META_PIXEL_ID` | `1234567890` | optional |

Never commit these values. `.env` files are git-ignored.

## 3. Deploy
1. Push the repository to GitHub and import it in Vercel (framework: Next.js; build command `npm run build`).
2. Run migrations against production (from your machine or a CI step) — **before** the first deploy and after every schema change:
   ```bash
   DATABASE_URL="<production url>" npx prisma migrate deploy
   ```
3. Create the first administrator (never use the demo seed in production):
   ```bash
   DATABASE_URL="<production url>" ADMIN_EMAIL="owner@yourdomain.co.za" ADMIN_PASSWORD="<long unique password>" npm run admin:create
   ```
   Add staff (orders & stock only) with `npm run admin:create -- --role=STAFF`.
4. Add your domain in Vercel → Domains and update DNS. HTTPS certificates are automatic; HSTS is sent in production.
5. Sign in at `https://yourdomain/admin/login`, open **Store settings** (delivery fee, contact details, notification email, hero image, social links), then create categories and products with real photography.

### Alternative: a VPS / Docker host
`npm ci && npm run build && npm run db:deploy && npm start` behind Nginx/Caddy with TLS. With a persistent disk you may use `STORAGE_DRIVER=local` (files in `./storage/uploads`; back this folder up) — otherwise use Cloudinary.

## 4. Optional demo data
`npm run db:seed` creates sample categories, products with generated artwork and sample testimonials. **Replace the sample testimonials with real reviews before launch**; do not run `--fresh` against production (it is blocked).

## 5. Maintenance
- **Backups:** enable automated daily backups / point-in-time recovery on your Postgres provider; Cloudinary retains originals.
- **Schema changes:** `npx prisma migrate dev --name <change>` locally → commit → `prisma migrate deploy` in production.
- **Dependencies:** `npm outdated` monthly; `npm audit --omit=dev`; run `npm test` and `npm run test:e2e` before deploying upgrades.
- **Monitoring:** Vercel logs/analytics; consider Sentry for error tracking (do not send PII).
- **Housekeeping:** expired sessions and rate-limit rows are cleaned lazily; optionally run `DELETE FROM "Session" WHERE "expiresAt" < now();` monthly.
- **Security:** rotate `SESSION_SECRET` (logs everyone out) and API keys if ever exposed; review the Admin → Audit log regularly; disable staff accounts when people leave.
