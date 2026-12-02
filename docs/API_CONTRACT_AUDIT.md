# FAST ABSENSI PRO MFR — API Contract Audit

**Branch:** `workers-staging-prep`  
**Status:** Read-only source audit; no application or database changes in this document.

## Scope inspected
- `app/page.tsx` (main client application)
- `app/api/absen/route.ts`
- `app/api/all-in/route.ts`
- `app/api/karyawan/route.ts`
- `lib/db.ts`
- `app/layout.tsx`
- `app/karyawan/page.tsx`

## 1. Main application contract: `/api/absen`

The main client sends these action names to `POST /api/absen`:

| Action | Client payload / purpose |
|---|---|
| `VERIFY_LOGIN` | `payload.emp_code`, `payload.pin_code`, `payload.device_detail` |
| `SUBMIT_PUNCH` | top-level `punches` array; offline attendance queue |
| `SAVE_EMPLOYEE` | `payload`, plus some call sites send `pinMap`, `weeklySchedules`, `employees` |
| `DELETE_EMPLOYEE` | `payload.id`, `payload.emp_code` |
| `SAVE_LOCATION` | `payload` location data |
| `SAVE_QR` | `payload.qrCode` |
| `SAVE_COMPANY_LOGO` | `payload.logoDataUrl` |
| `DELETE_COMPANY_LOGO` | empty `payload` |
| `SAVE_SYSTEM_RULES` | `payload.cooldownHours`, `payload.lateToleranceMinutes` |
| `SET_EMPLOYEE_QR_MODE` | employee code/id, enabled flag and notification |
| `SAVE_SCHEDULE_POSTER` | `payload.poster` |
| `DELETE_SCHEDULE_POSTER` | `payload.posterCleared` |
| `UPDATE_ENTRY` | attendance entry id/UUID, type, timestamp and notes |
| `DELETE_ENTRY` | attendance entry id and client UUID |
| `AI_GEMINI_SYNC_SCHEDULE` | employees, weekly schedules, poster state and health report |

The client also calls `GET /api/absen` without a key. It expects a response with `ok`, and may consume `dbConnected`, `employees`, `locations`, `entries`, `pinMap`, `weeklySchedules`, `qrPerEmployee`, `qrNotifications`, `officeQr`, `cooldownHours`, `lateToleranceMinutes`, `companyLogo`, `schedulePoster`, `posterCleared`, and `deletedEntryUuids`.

### Confirmed mismatch
The current `app/api/absen/route.ts` does not dispatch any of those 15 actions. Its POST handler only accepts generic `{ key, value }` writes or a `bulk` object. Its GET handler returns generic key/value storage as `{ success, data }`, not the main client's expected `{ ok, ...state }` response. Therefore the main client/server contract is currently incompatible at this route.

The GET handler also allows a caller to read all rows when no `key` is supplied. POST and DELETE allow arbitrary key/value writes and deletes. No authentication, authorization, action allowlist, or per-action validation is present in this route.

## 2. Separate `/api/karyawan` contract and risks
- GET selects and returns `id_karyawan, nama, pin, role` for every employee.
- Login compares a plaintext PIN and returns the matched row including `pin`.
- POST upserts an employee and defaults an omitted PIN to `1234`.
- DELETE removes an employee by ID.
- No session validation or role authorization is visible in this route.
- If the employee table is empty, `ensureTables()` seeds predictable sample admin and employee credentials.

Do not simply remove the PIN field from responses until all clients are migrated to a safe login response; however, plaintext PIN storage and exposure must be replaced as part of a coordinated authentication migration.

## 3. Separate `/api/all-in` contract and risks
- GET returns settings, all employee rows (including `pin_code`), and up to 500 attendance rows.
- POST supports employee CRUD/import, attendance recording/edit/delete, and settings updates.
- Tables are created and default admin credentials are seeded during request handling.
- No authentication or role authorization is visible in the handlers.
- Employee PINs are stored and queried in plaintext.

This endpoint uses a separate `allin_*` table family. Do not assume it is the same data model as `absensi_store` or the `karyawan` tables.

## 4. Client-side session and PIN observations
- Main app keeps a staff session marker and employee identifiers in browser localStorage.
- Main app also maintains a local PIN map and merges it with employee records for offline login.
- The main login flow attempts local matching, then fetches the full main API state, then attempts `VERIFY_LOGIN`.
- The offline queue submits punches to `SUBMIT_PUNCH` and expects `ok` plus `syncedUuids` / `syncedCount`.
- A browser localStorage session marker is not a server-verifiable authenticated session. It must not be treated as authorization by a server route.

## 5. Data model boundaries
The repository currently contains at least three distinct storage shapes:
1. `absensi_store` generic JSON key/value table through `lib/db.ts`.
2. `karyawan`, `jadwal_keberangkatan`, and `log_absensi` SQL tables through `/api/karyawan`.
3. `allin_settings`, `allin_employees`, and `allin_attendance` through `/api/all-in`.

A migration must first identify which UI routes and users rely on each model. Do not merge tables, rename columns, seed/delete rows, or run schema changes against the production Turso database during this audit.

## 6. Safe remediation sequence
1. Build a complete field-level contract for every action and every GET response field, including validation, error shape, and expected success response.
2. Decide the canonical attendance/employee model without modifying existing production tables.
3. Implement server-verifiable sessions and role checks in an isolated staging environment; never rely on localStorage flags for authorization.
4. Replace plaintext PIN handling with a one-way password/PIN hash and a controlled reset/rotation process. Preserve a compatibility migration plan for existing QR labels and offline users.
5. Add explicit action dispatch, schema validation, payload size limits, rate limits where supported, and safe error messages.
6. Add automated tests against a disposable staging database with synthetic users and punches.
7. Only after review and backup/restore validation, plan a separately approved production migration.

## 7. Explicitly not done
- No application source code changed by this audit.
- No database was contacted or modified.
- No credentials, Vercel settings, Cloudflare settings, DNS, or deployments were changed.
- No build, typecheck, lint, integration, or end-to-end test has been run as part of this audit.
