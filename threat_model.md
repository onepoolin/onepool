# Threat Model

## Project Overview

This project is a publicly deployed reward-pool web application running on Replit at `onepool.in`. It uses a React/Vite frontend in `artifacts/one-pool`, an Express 5 API in `artifacts/api-server`, PostgreSQL via Drizzle in `lib/db`, Clerk for authentication, Razorpay for payments, and Replit object storage for uploaded files. Users manage profiles, subscriptions, wallet balances, gameplay, withdrawals, and KYC documents; admins manage users, payouts, fraud events, content, and pool operations.

Production assumption notes:
- The deployment is public, so all unauthenticated endpoints are internet reachable.
- `NODE_ENV=production` in production.
- `artifacts/mockup-sandbox` is dev-only unless proven otherwise and should normally be ignored.

## Assets

- **User accounts and sessions** — Clerk identities, session state, admin status, and ban state. Compromise enables impersonation and privileged actions.
- **Wallet and payout state** — wallet balances, transaction history, withdrawal requests, and admin wallet adjustments. Integrity failures here directly become financial loss.
- **Subscription and payment state** — Razorpay orders, payment IDs, subscription tiers, and renewal/downgrade state. Incorrect verification can mint paid access or monetary credits.
- **KYC and PII** — PAN numbers, Aadhaar numbers, names, and uploaded identity documents. Disclosure would expose highly sensitive personal data.
- **Pool and draw state** — tickets, pools, draw results, and prize payouts. Tampering affects platform fairness and can shift funds.
- **Application secrets and infrastructure access** — database credentials, Clerk secret key, Razorpay secret key, storage signing capability, and any mail/push secrets.
- **Admin operations and audit history** — moderation, payout approval, wallet credits/debits, fraud handling, and content changes. Abuse has high impact even without code execution.

## Trust Boundaries

- **Browser to API** — all client input is untrusted, including authenticated users. Every privileged or financial action must be enforced server-side.
- **API to PostgreSQL** — the API has broad authority over users, wallets, KYC, and admin data. Injection or missing authorization at the API layer can expose or modify the entire application state.
- **API to Razorpay** — the server trusts payment identifiers and signatures coming back from the client and Razorpay. Payment verification must bind a payment to the expected order, user, product, and amount.
- **API to object storage** — the API can mint signed upload URLs and serve stored objects. Misplaced access control exposes private documents or enables untrusted file storage abuse.
- **Public to authenticated to admin surfaces** — some routes are intentionally public, many are user-authenticated, and `/admin/*` routes are highly privileged. These boundaries must be explicit and enforced on the server.
- **Production to dev-only artifacts** — `artifacts/mockup-sandbox` is not production. Security effort should focus on `artifacts/api-server`, `artifacts/one-pool`, shared libraries, and only revisit dev-only code if production reachability is demonstrated.

## Scan Anchors

- **Production entry points**: `artifacts/api-server/src/app.ts`, `artifacts/api-server/src/routes/index.ts`, `artifacts/one-pool/src/pages/**`.
- **Highest-risk code areas**: `artifacts/api-server/src/routes/wallet.ts`, `subscriptions.ts`, `admin.ts`, `kyc.ts`, `storage.ts`, `social-tasks.ts`, and `artifacts/api-server/src/engine/**`.
- **Global authz choke points**: `artifacts/api-server/src/routes/index.ts` and `artifacts/api-server/src/middlewares/banCheck.ts`, because router mount order determines whether suspension controls apply consistently.
- **Public surfaces**: health/content/marketing-style routes, Clerk proxy path, payment/order creation flows, and storage routes unless auth is enforced.
- **Authenticated user surfaces**: `/users/me`, wallet, subscriptions, gameplay, push, notifications, KYC.
- **Admin surfaces**: `/admin/*` routes across `admin.ts`, `content.ts`, `marketing.ts`, `engine.ts`, and any payout/fraud review endpoints.
- **Dev-only surfaces usually out of scope**: `artifacts/mockup-sandbox/**`.

## Threat Categories

### Spoofing

The application relies on Clerk identities and a database `isAdmin` flag. Protected endpoints must reject missing or forged authentication and must not infer privileged status from client-controlled fields. Payment and webhook-related flows must also verify that a callback or client-reported payment actually belongs to the expected user and server-created order.

Required guarantees:
- All user-specific routes MUST require a valid Clerk-authenticated user.
- All admin routes MUST verify `isAdmin` server-side for the authenticated principal.
- Payment verification MUST bind each payment to the server-created order, the authenticated user, and the intended purchase.

### Tampering

Users can submit profile data, KYC fields, wallet actions, payment verification payloads, and storage object paths. The main tampering risks are client-controlled financial values, unsafe order/plan transitions, and user-supplied object references being accepted without ownership checks.

Required guarantees:
- Financial credits, debits, and subscription changes MUST be derived from server-side records, not client-reported values.
- Payment verification MUST be single-use and idempotent.
- User-supplied storage paths or document references MUST be validated as objects the user is allowed to attach.
- Admin-only mutations MUST remain unreachable to regular users.

### Information Disclosure

The project stores KYC identity documents and sensitive personal data. Admin APIs also expose broad user, fraud, and payout data. Any public or weakly protected storage/object route can leak documents; any over-broad authenticated response can leak other users' data.

Required guarantees:
- KYC documents and private stored objects MUST not be retrievable without authentication and authorization.
- Admin-only data MUST never be returned from user-level routes.
- Logs and error responses MUST avoid disclosing secrets, raw KYC numbers, or internal stack traces.

### Denial of Service

The public deployment exposes order creation, file-upload URL minting, and several unauthenticated/public endpoints. Storage signing, uploads, and expensive business operations can be abused if left unauthenticated or unbounded.

Required guarantees:
- Public endpoints that allocate resources or trigger paid/storage-intensive operations MUST have appropriate access control or abuse resistance.
- File upload flows MUST not allow anonymous users to consume private storage indefinitely.
- Long-running external calls SHOULD have timeouts and safe failure behavior.

### Elevation of Privilege

The highest-risk privilege boundaries are regular user to admin, free user to paid tier, and ordinary user to wallet credit recipient. Any route that trusts client-provided payment fields, order references, or object paths can let an attacker gain monetary or premium privileges they did not legitimately earn.

Required guarantees:
- Subscription tier changes MUST only happen after validating the correct paid order for the authenticated user.
- Wallet credits MUST only occur once per confirmed payment and for the amount recorded by the payment provider or server-side order.
- Private object access MUST enforce owner/admin or ACL checks before serving content.
- Suspension controls for banned accounts MUST apply consistently across privileged routers, including `/admin/*`.
