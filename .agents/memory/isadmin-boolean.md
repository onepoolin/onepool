---
name: isAdmin boolean migration
description: Migration 008 converted isAdmin from text to boolean; all comparison and OpenAPI schema changes required.
---

## Rule
`isAdmin` is a **boolean** column as of migration 008. Never compare it as a string.

**Why:** Migration 008 ran `ALTER TABLE users ALTER COLUMN is_admin TYPE boolean USING is_admin::boolean`. Before this fix, three OpenAPI schemas (User, UserDetail, UserAdmin) still declared `isAdmin: type: string`, causing the generated TypeScript client to type it as `string | undefined`. All frontend code used `=== "true"` which silently broke admin routing.

**How to apply:**
- OpenAPI spec: `isAdmin` must be `type: boolean` in User, UserDetail, and UserAdmin schemas.
- Frontend comparisons: `=== true` / `!== true` (not `=== "true"`).
- Function parameters that accept isAdmin as argument must be typed `boolean | undefined`, not `string`.
- After any openapi.yaml change to isAdmin, run `pnpm --filter @workspace/api-spec run codegen`.
- The admin.tsx `handleToggleAdmin` takes `currentIsAdmin: boolean | undefined` and toggles with `!currentIsAdmin`.
