# API and security audit — staging only

Date: 2026-12-02  
Repository: `Faisal2504/absensi-neon`  
Branch: `workers-staging-prep`

## Changes applied

### Service worker API isolation

Updated `public/sw.js` to version `fast-absensi-mfr-v2`.

- Same-origin `/api/*` requests always go directly to the network.
- Requests with credentials or `cache: "no-store"` bypass Cache Storage.
- Old `fast-absensi-mfr-*` caches are deleted during activation.
- Only same-origin non-API GET requests can use the existing cache fallback.
- No new cache-writing behavior was added.

This reduces the risk of a stale/private API response being served from Cache Storage. It is not a substitute for server-side authentication and authorization.

## Critical API contract mismatch

The main client `app/page.tsx` sends these action names to `POST /api/absen`:

- `VERIFY_LOGIN`
- `SUBMIT_PUNCH`
- `SAVE_EMPLOYEE`
- `DELETE_EMPLOYEE`
- `SAVE_LOCATION`
- `SAVE_QR`
- `SAVE_COMPANY_LOGO`
- `DELETE_COMPANY_LOGO`
- `SAVE_SYSTEM_RULES`
- `SET_EMPLOYEE_QR_MODE`
- `SAVE_SCHEDULE_POSTER`
- `DELETE_SCHEDULE_POSTER`
- `UPDATE_ENTRY`
- `DELETE_ENTRY`
- `AI_GEMINI_SYNC_SCHEDULE`

The current `app/api/absen/route.ts` does not dispatch these actions. It only handles generic `key`, `value`, and `bulk` writes. The client also expects a server-state response containing fields such as employees, entries, locations, settings, and login matches. The existing route does not produce that contract.

Do not attempt to fix this by blindly accepting and persisting arbitrary action payloads. Each action needs explicit validation, authentication, authorization, field allow-lists, size limits, and a documented database mapping. This mismatch is a likely cause of application sync/login features failing even if the framework build succeeds.

## Other exposed API risks

### `app/api/all-in/route.ts`

- GET selects all employee columns, including `pin_code`, and returns them to the browser.
- Login currently returns a selected user object that also contains `pin_code`.
- Table initialization inserts a predictable default admin PIN.
- POST actions can create/update/delete employees and attendance or change settings without visible session/role authorization in this route.

### `app/api/karyawan/route.ts`

- GET returns the employee PIN column.
- Login returns the PIN in the returned user object.
- Employee create/update/delete operations have no visible session/role authorization.
- Empty-table initialization inserts predictable demo accounts and PINs.

### `app/api/absen/route.ts`

- GET can return the entire key/value store.
- POST and DELETE permit writes/deletes without visible authentication/authorization.
- It must not be connected to production data in this state.

### `app/api/app/api/db-status/route.ts`

- Returns environment variable names and connection diagnostics. Avoid returning raw environment inventory or internal error details to unauthenticated clients in a production version.

## QR and PIN exposure

`app/page.tsx` constructs employee QR payloads that include the employee PIN, and builds a third-party QR image URL containing the payload in its query string. This exposes PIN material to anyone who can scan the QR and potentially to the QR image service, browser history, proxy logs, and network telemetry.

Do not generate QR codes containing PINs. A safe replacement needs a random, revocable, non-secret employee token stored server-side, with server-side validation and a migration plan for existing QR labels. Do not silently change this payload before the QR login verification path is migrated, because existing printed QR codes would stop working.

## Required order of work

1. Design one authentication/session model and role checks (admin, manager, employee) shared by every API route.
2. Decide the canonical data model and database. The repository currently contains multiple overlapping schemas and API styles; do not merge them automatically.
3. Implement explicit handlers for the 15 actions above, based on the actual client payloads and expected response state.
4. Remove PIN fields from all API responses; store password/PIN verifiers using a suitable one-way password hash and migrate existing records safely. Do not seed default production credentials.
5. Replace PIN-in-QR with revocable opaque tokens and migrate/reissue existing QR codes.
6. Add validation and tests for authentication, role authorization, malformed payloads, duplicate offline punch UUIDs, data size limits, and all action responses.
7. Only then test with a dedicated staging Turso database and synthetic employees. Never point tests at the production database.
8. Run install, typecheck, lint, framework build, route integration tests, and browser E2E. Record actual command results before marking anything passed.
9. After these pass, resume the Vinext and Cloudflare Workers compatibility stages.

## Verification status

- Source review completed for the main page, API route files, database adapter, Tigris adapter, layout, service worker, and config files.
- Service worker API bypass change committed on this staging branch.
- No dependencies were installed or upgraded.
- No DB schema/data, secrets, production configuration, or deployments were changed.
- No build, typecheck, lint, integration test, or E2E test was run from this GitHub-only editing session. Do not describe the application as error-free or production-ready.
