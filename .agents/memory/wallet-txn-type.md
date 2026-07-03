---
name: wallet_transactions type constraint
description: The wallet_transactions table has a DB-level CHECK constraint on the type column; new types must be added to it via migration.
---

## Rule
When inserting a new `type` value into `wallet_transactions`, always add it to the CHECK constraint in the DB AND document it in a migration file.

**Why:** The table has a hard CHECK constraint (`wallet_transactions_type_check`). Inserting an unknown type raises a constraint violation error. The error was silently swallowed by a `catch { /* non-critical */ }` block in social-tasks.ts, causing the wallet ledger entry to never be written. This produced zero observable errors but missing audit data.

**How to apply:**
- Before inserting a new transaction type, check: `psql -c "\d wallet_transactions"` and inspect the CHECK constraint.
- Add to constraint via: `ALTER TABLE wallet_transactions DROP CONSTRAINT wallet_transactions_type_check, ADD CONSTRAINT wallet_transactions_type_check CHECK (type = ANY (ARRAY[...,'new_type']));`
- Document in `lib/db/migrations/00N_....sql`.

## Current allowed types (as of migration 005)
`deposit`, `withdrawal`, `prize`, `refund`, `fee`, `subscription`, `social_task`
