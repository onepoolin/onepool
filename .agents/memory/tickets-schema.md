---
name: tickets table schema
description: The tickets table has a source column (TEXT default 'base') and a UNIQUE constraint on ticket_number, added in migration 005.
---

## Current schema (as of migration 005)
- `id` — PK
- `pool_id` — FK to pools
- `user_id` — FK to users
- `ticket_number` — TEXT NOT NULL, UNIQUE (enforced by index `tickets_ticket_number_unique`)
- `source` — TEXT NOT NULL DEFAULT 'base' (values: `'base'` for subscription, `'bonus'` for earned)
- `created_at` — TIMESTAMPTZ

**Why:** The Drizzle schema originally omitted `source` and `unique`, while the route code passed `source: "bonus"` (silently dropped by Drizzle) and used timestamp-based ticket numbers without a unique guard. Added in migration 005.

**How to apply:**
- Use `source: "bonus"` for all bonus/game/task tickets; `source: "base"` for subscription-issued tickets.
- Ticket number collisions are now caught by the unique index — no silent duplicates.
