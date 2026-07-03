# Security Policy — One Pool

## Reporting a Vulnerability

Please report security issues privately to **security@onepool.in** (or the project owner directly). Do not open a public GitHub issue for security vulnerabilities.

We aim to acknowledge reports within 48 hours and release a fix within 7 days for critical issues.

---

## Remediation Summary (Audit — July 2026)

The following findings were identified and remediated across four severity tiers.

### CRITICAL

| ID | Finding | Fix |
|----|---------|-----|
| C1 | No rate limiting — payment/withdrawal/deposit/KYC/game/storage endpoints open to abuse | Added `express-rate-limit` global limiter (200 req/15 min) + per-route limiters with per-user keying: payment-order (10/min), withdrawal (5/min), deposit (10/15 min), KYC (3/hr), games (30/min per user), social-task (20/min), storage-upload (20/min) |
| C2 | Draw engine race condition — concurrent `executeDraw` calls could double-credit prizes | Wrapped entire draw in `db.transaction()` with `SELECT … FOR UPDATE` pessimistic lock on the pool row; wallet credits inside the same transaction |
| C3 | `banCheck` catch block called `next()` on DB error — banned users could slip through on errors | Catch block now returns HTTP 503 instead of calling `next()` |
| C4 | No security headers (XSS, clickjacking, MIME-sniff, HSTS) | Added `helmet` with CSP, HSTS (1 year + preload), X-Frame-Options DENY, XSS filter |

### HIGH

| ID | Finding | Fix |
|----|---------|-----|
| H1 | CORS open to all origins | CORS restricted to `REPLIT_DOMAINS` env list; dev allows only localhost ports |
| H2 | `Math.random()` used for Fisher-Yates shuffle in draw | Replaced with `crypto.randomInt()` (CSPRNG) |
| H3 | Body parser limit missing — DoS via large payloads | Added `express.json({ limit: "100kb" })` globally; `validateBody` Zod schemas on all financial mutating endpoints |
| H4 | Pay-with-wallet used read-then-write pattern — race allows overdraft | Single `UPDATE … WHERE balance_paise >= amount` in a transaction; zero rows = insufficient funds |
| H5 | Unhandled promise rejections crash the process silently | Added `process.on("unhandledRejection")` and `process.on("uncaughtException")` in `index.ts` |

### MEDIUM

| ID | Finding | Fix |
|----|---------|-----|
| M1 | `testing.ts` router mounted unconditionally — exposes reset endpoints in production | Router is now dynamically imported only when `NODE_ENV !== "production"` |
| M2 | Pino serializer logged full URL paths including user IDs | Path serializer now redacts numeric segments (e.g. `/users/123` → `/users/:id`) |
| M3 | Social-task visit nonce stored in in-process `Map` — lost on restart/scale | Replaced with DB-backed `social_task_visit_nonces` table (migration 009); atomic DELETE-on-consume enforces one-time use across restarts and instances |
| M4 | `isAdmin` column stored as TEXT `"true"/"false"` — type confusion risk | Migrated to `boolean` (migration `008_is_admin_boolean.sql`); all string comparisons updated across 10 files |
| M5 | Clerk User ID included in Razorpay order notes (PII in third-party system) | Removed `clerkId` from order notes; only internal `userId` retained |
| M6 | Failed admin-auth checks logged nothing — no forensic trail | All `checkAdmin` functions now emit `logger.warn` with clerk ID and path on failure |

### LOW

| ID | Finding | Fix |
|----|---------|-----|
| L1 | UPI ID validated only by `includes("@")` — too permissive | Tightened to regex `/^[a-zA-Z0-9._-]{3,}@[a-zA-Z]{3,}$/`; also enforced via `validateBody` Zod schema |
| L2 | Stack traces returned in 500 responses (leaks internals) | Global Express error handler returns generic `{ error: "Internal server error" }` with no stack |
| L3 | Social-task visit cookie set with `sameSite: "lax"` | Changed to `sameSite: "strict"` |

---

## Security Architecture

- **Authentication**: Clerk (OpenID Connect). All user-specific routes require a valid Clerk session verified server-side.
- **Authorization**: `isAdmin` boolean column in PostgreSQL, verified server-side on every admin action. All admin route files emit `logger.warn` on authorization failure with path and clerk ID.
- **Payments**: Razorpay HMAC signature verified server-side; all amounts derived from server-side order records, never from client-reported values. Clerk User ID not included in Razorpay notes.
- **Financial operations**: All wallet debit/credit operations use `db.transaction()` with conditional `WHERE balance_paise >= amount` guards to prevent overdraft races.
- **Draw fairness**: Prize draw uses cryptographically secure RNG (`crypto.randomInt`), wrapped in a `SELECT … FOR UPDATE` transaction to prevent double execution. All prize wallet credits happen atomically inside the same transaction.
- **Social task tokens**: Visit tokens are HMAC-signed; nonces stored in `social_task_visit_nonces` DB table for one-time use across restarts and scale-out.
- **Request validation**: `validateBody` Zod middleware enforces typed schemas on all financial mutating endpoints (withdraw, deposit, topup, subscription create-order, pay-with-wallet).
- **Rate limiting**: `express-rate-limit` at global and per-route granularity; game endpoints use per-user keying; storage/payment/withdrawal/deposit endpoints have tighter windows.
- **Security headers**: `helmet` enforced on all responses — CSP, HSTS (1 year, preload), X-Frame-Options DENY, X-Content-Type-Options nosniff.
- **CORS**: Restricted to domains listed in `REPLIT_DOMAINS`; dev allows localhost only (no wildcard in any mode).
