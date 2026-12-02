# Staging Auth Test Runbook — FAST ABSENSI PRO MFR

**Branch:** `workers-staging-prep`  
**Status:** Prepared; execution blocked until an isolated staging database is configured.  
**Safety:** This runbook must never be run against production Turso.

## 1. Current verified source facts

- `lib/db.ts` reads `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.
- `getDb()` caches one LibSQL client per runtime.
- `lib/server-auth.ts` creates `auth_sessions` lazily when session functions are called.
- The session helper currently uses the same `getDb()` connection as the application. Therefore, merely calling `createSession()`, `getSession()`, or `revokeSession()` can create or mutate tables in whichever database is configured.
- Root `/api/absen` is currently a generic key/value endpoint, not the action contract expected by the root UI. Do not use it as a working auth integration test yet.

## 2. Required isolation gate

Before running any test that imports and calls `lib/server-auth.ts`:

1. Create a separate disposable Turso database dedicated to staging. Do not clone production data into it.
2. Use synthetic employee identifiers and synthetic attendance rows only.
3. Configure `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` only in the staging test environment's secret store. Never put tokens in source files, workflow YAML, logs, screenshots, or chat.
4. Confirm the configured database hostname/name is the dedicated staging database. If it cannot be positively distinguished from production, STOP.
5. Confirm the staging app/test environment does not inherit production secrets.
6. Take an export/backup of the empty staging database before the first schema test.

**Do not run the auth helper locally or in a deployed environment until this gate is complete.** It calls the configured database and can create `auth_sessions`.

## 3. Synthetic fixture design

Use only fake records, for example:

| emp_code | full_name | role | PIN for test only |
|---|---|---|---|
| STG-ADM-001 | Staging Admin | ADMIN | 482691 |
| STG-MGR-001 | Staging Manager | MANAGER | 573812 |
| STG-STF-001 | Staging Staff | STAFF | 694123 |

These are disposable test values, not production credentials. Do not copy employee data from production.

The fixture should include:
- One synthetic record per role.
- One synthetic attendance record per employee.
- No real names, phone numbers, device identifiers, selfies, location traces, or QR labels.

## 4. Test sequence (run only after isolation gate)

### A. PIN hashing
- Hash a valid 4–12 digit test PIN.
- Verify the correct PIN succeeds.
- Verify a wrong PIN fails.
- Verify malformed PINs fail.
- Verify two hashes of the same PIN differ because salts are random.
- Verify malformed/unsupported stored hash strings fail closed.
- Verify no API response or log contains raw PIN or stored hash.

### B. Session lifecycle
- Create session for each synthetic role using role read from the synthetic employee fixture, never from request JSON.
- Verify returned token is not stored in plaintext in the database; only its SHA-256 hash should be stored.
- Verify a valid cookie resolves to the expected user and role.
- Verify missing, malformed, expired, and revoked tokens return no session.
- Verify logout revokes the session and clears the cookie.
- Verify session expiry is 12 hours.
- Verify cookie flags: HttpOnly, Secure, SameSite=Lax, Path=/, no Domain.

### C. Origin/CSRF checks
- Same-origin POST is accepted by the origin guard.
- Different-origin POST is rejected.
- Missing Origin is rejected by the current helper; confirm supported PWA/APK request behavior before enabling this globally.
- GET requests do not mutate application state.

### D. Authorization matrix
- STAFF cannot create/delete employees or change global settings.
- MANAGER receives only the explicitly approved limited scope.
- ADMIN can perform approved administrative actions.
- Role and user ID in request body cannot override session identity.
- A STAFF user cannot submit an attendance punch for another employee.
- An employee deactivated or whose role changed cannot keep stale privileges.

### E. Offline sync and QR regression
- Queue a synthetic punch offline, reconnect, and verify exactly-once sync by `client_uuid`.
- Reject a punch whose employee identity differs from the authenticated user/device grant.
- Retry behavior must not duplicate punches.
- Confirm legacy PIN-bearing QR payloads are not emitted by the new flow.
- Verify opaque QR token revocation and reissue before retiring legacy QR labels.

### F. Regression checks
- Login/logout, dashboard, staff attendance, admin employee CRUD, schedules, locations, QR, company logo, poster, attendance edit/delete, and offline queue.
- Confirm no PIN/hash fields are present in public employee payloads.
- Confirm existing production data is not accessed or modified.

## 5. Evidence to retain

Record:
- Staging database identifier (non-secret name only).
- Git commit SHA and test runner version.
- Test case, pass/fail, timestamp, and sanitized error.
- Before/after row counts for staging tables.
- Staging backup/export identifier.

Never record tokens, PINs, cookie values, database URLs containing credentials, selfies, or real employee data.

## 6. Current test status

| Item | Status |
|---|---|
| Source inspection | Complete |
| Test runbook | Prepared |
| Dedicated staging DB configured | Not verified |
| Synthetic fixtures loaded | Not run |
| PIN hash tests | Not run |
| Session lifecycle tests | Not run |
| CSRF/authorization tests | Not run |
| Offline/QR regression | Not run |
| Build/typecheck/lint | Not run |

## 7. Stop conditions

Stop immediately if:
- Database identity is unclear or resembles production.
- Production secrets are inherited by the staging job.
- Any real employee data appears in fixtures/logs.
- A test requires modifying `main`, Vercel production, DNS, Cloudflare production settings, or a production secret.
- A migration would change legacy QR labels, employee PINs, or attendance history without an approved recovery plan.

No production operation is authorized by this runbook.
