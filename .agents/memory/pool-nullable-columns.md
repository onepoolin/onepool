---
name: Pool nullable columns
description: openAt and drawAt are nullable in pools table since Task #8; code using them must guard for null.
---

# Pool nullable columns

`open_at` (new) and `draw_at` are both nullable TIMESTAMP WITH TIME ZONE columns in the `pools` table.

**Why:** Scheduled pools start in "pending" status with no dates set; admin sets them later via PATCH. Pools without drawAt never auto-draw. The PoolStats API also returns nullable drawAt for active pools that have no scheduled draw time.

**How to apply:**
- Any code doing `new Date(pool.drawAt)` must guard: `pool.drawAt ? new Date(pool.drawAt) : null`
- Any code doing `pool.drawAt.toISOString()` must guard: `pool.drawAt?.toISOString() ?? null`
- Drizzle WHERE clauses using `lte(poolsTable.drawAt, now)` are safe — null columns return false/unknown in PG comparisons, so they never match
- `isNotNull(poolsTable.openAt)` needed when explicitly filtering for pools with a set openAt (e.g. in checkAndOpenScheduledPools)

**Pool status lifecycle:** pending → active → completed (or cancelled). "pending" = openAt in the future or no openAt yet set. Engine opens pending pools automatically when openAt passes.
