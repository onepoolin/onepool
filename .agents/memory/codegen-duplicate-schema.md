---
name: Codegen duplicate schema fix
description: orval silently fails with "Failed to resolve input" when the openapi.yaml has duplicate component schema keys; InputTransformerFn was removed from orval 8.9.1
---

## Rule
Before adding a new schema to `components/schemas` in `lib/api-spec/openapi.yaml`, always grep for the schema name to confirm it doesn't already exist.

**Why:** Duplicate YAML keys (e.g., two `SocialTask:` entries) cause the orval bundler (`@scalar/json-magic/bundle`) to fail with the opaque error "Failed to resolve input: Please provide a valid string value or pass a loader to process the input" — it doesn't mention the duplicate key.

**How to apply:**
```bash
grep -n "^    SocialTask:\|^    MyNewSchema:" lib/api-spec/openapi.yaml
```
If the name already exists, rename your new schema (e.g., `UserTask` instead of `SocialTask`).

## orval.config.ts type import
`InputTransformerFn` was removed from orval 8.9.1's public API. Do NOT import it. Use `(config: any) => any` inline type annotation for the transformer function instead. If no title transformation is needed (title is already "Api" in the YAML), the transformer can be omitted entirely.
