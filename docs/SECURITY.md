# Security

| Threat | Mitigation | Where |
|---|---|---|
| Password theft | Argon2id (m=19 MiB, t=2, p=1 — OWASP); never logged; policy ≥10 chars, letters+digit, common-password list | `server/auth/password.ts`, `lib/validation.ts` |
| Account enumeration | Identical login error for unknown/wrong/locked/disabled; dummy hash verification equalises timing; identical password-reset response | `services/auth.ts`, `auth-actions.ts` |
| Brute force | Per-IP (20/15 min) and per-account (10/15 min) rate limits + account lockout after 5 failures for 15 min | `auth-actions.ts`, `services/auth.ts` |
| Session hijacking / fixation | 256-bit random tokens, only SHA-256 stored; cookie `HttpOnly`, `Secure`, `SameSite=Lax`, `__Host-` prefix in production; new token on every login; staff sessions hard-capped at 8 h; logout deletes the session; password reset/change and account disable revoke **all** sessions | `server/auth/session*.ts` |
| Broken access control | Every admin page calls `requireStaff(permission)`; **every service function** calls `assertCan(actor, permission)` (defence in depth). Middleware is only an optimistic redirect. Role/permission matrix in `rbac.ts`. Tested for anonymous, customer, staff, admin | `server/auth/rbac.ts`, tests |
| IDOR | Order confirmation requires a secret 192-bit token (hash stored); tracking requires reference + matching email and returns no phone/street; account order pages query by `userId` | `services/orders.ts` |
| SQL injection | Prisma ORM; raw SQL only through tagged-template parameters (`$queryRaw\`…${x}\``) — never string concatenation | everywhere |
| XSS | React escaping; no user HTML rendered; strict nonce-based CSP with `strict-dynamic`; JSON-LD escaped; email templates escape all values; SVG uploads rejected | `middleware.ts`, `email/templates.ts` |
| CSRF | Server Actions: Next.js Origin/Host check; REST: middleware rejects cross-origin non-GET; `SameSite=Lax` cookies | `middleware.ts` |
| Malicious uploads | Admin-only; 8 MB limit; magic-byte sniffing; decode with Sharp (pixel limit); **re-encode to WebP** (neutralises polyglots, strips EXIF/GPS); random filenames; served from outside `/public` with strict key whitelist, `nosniff` and sandbox CSP | `storage/*`, `app/media` |
| Clickjacking etc. | `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS (prod), no `X-Powered-By` | `next.config.ts` |
| Price tampering | Server re-reads prices/stock from DB at checkout; client prices ignored (tested) | `services/orders.ts` |
| Open redirect | `next` parameter restricted to same-site relative paths | `auth-actions.ts` |
| Spreadsheet injection | CSV export neutralises `= + - @` | `newsletter-export` |
| Secrets exposure | All secrets in env vars, validated at startup (names only in errors), `.env*` git-ignored, only `NEXT_PUBLIC_*` analytics IDs reach the browser | `server/env.ts` |
| Sensitive logging | Prisma query logging off; errors logged by name only; audit metadata scrubbed of password/token/secret keys | `db.ts`, `services/audit.ts` |
| Analytics privacy | GA/Meta Pixel only load when configured, IP anonymised, no PII sent | `components/analytics.tsx` |
| Payment fraud (future) | No card data collected; provider interface requires server-side verification before marking PAID | `server/payments` |

**Audit log** records staff sign-ins, lockouts, product/price/stock/category/order/customer/settings changes, password resets and exports.

## Known limitations / recommendations
- `npm audit` reports a high-severity advisory in `deepmerge-ts`, used only by the Prisma **CLI** config loader (build/migration tooling, not the running app). It is not reachable from user input. Upgrade to Prisma 7 when convenient to clear it.
- Rate limiting is per IP hash; behind a proxy ensure `X-Forwarded-For` is set by a trusted proxy (Vercel does this).
- Consider adding 2FA (TOTP) for admin accounts, and a WAF/bot protection (e.g. Vercel Firewall or Cloudflare Turnstile on checkout) as volume grows.
- Have the privacy policy, terms and returns policy reviewed for POPIA/CPA compliance before launch.
