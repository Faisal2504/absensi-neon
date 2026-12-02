# FAST ABSENSI PRO MFR — Server Authentication Design (Staging Proposal)

**Branch:** `workers-staging-prep`  
**Status:** Design only. This document does not implement authentication or change database schemas.

## Executive decision

The application currently has no server-verifiable login session shared by its API routes. Browser localStorage flags and employee identifiers are client-controlled and cannot authorize a request. The existing `/api/absen`, `/api/karyawan`, and `/api/all-in` endpoints must not be treated as protected.

Implement one authentication boundary shared by all private API routes before enabling writes or exposing employee/attendance data. Keep the existing production deployment and database unchanged until a separate migration is approved.

## 1. Findings that determine the design

- `/api/absen` exposes a full generic key/value store on GET and arbitrary writes/deletes on POST/DELETE; it has no session or role checks.
- `/api/karyawan` returns plaintext PINs, authenticates against plaintext PINs, and seeds predictable demo credentials when its employee table is empty.
- `/api/all-in` returns employee rows with plaintext `pin_code`, seeds a predictable admin PIN, and exposes employee, attendance, and settings mutations without role checks.
- The main UI stores staff session markers, IDs, and PIN mappings in localStorage. These are not proof of identity to a server.
- The repository uses three distinct database models. Authentication rollout must not silently merge or rewrite them.

## 2. Proposed session model

Use a server-issued opaque session token in a cookie:
- Cookie name: `__Host-fast_absensi_session` in production HTTPS (a staging-specific name may be used for preview deployments).
- Attributes: `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age` bounded by the session lifetime. Do not set a Domain attribute for a `__Host-` cookie.
- Generate a cryptographically random token with Web Crypto; store only a SHA-256 hash of the token in a dedicated sessions table.
- Session record fields: session id, token hash, employee/user id, role, created time, expiry time, revoked time, last-seen time, and optional device label. Never store raw session tokens.
- Every protected request resolves the cookie hash to an active, unexpired session and loads current account status/role from the server-side user record. Do not trust a role supplied by the browser.
- Logout revokes the session server-side and clears the cookie.
- Rotate the session on successful login and privilege changes. Revoke sessions on account disable/PIN reset.
- Enforce origin/CSRF checks for state-changing cookie-authenticated requests; SameSite is defense-in-depth, not the only CSRF control.

A signed stateless cookie alone is not the preferred first implementation because immediate logout, account disable, and role revocation need a reliable server-side revocation mechanism.

## 3. PIN credential handling

- Stop returning PINs in employee list and login responses.
- Store a one-way credential verifier, never the original PIN.
- Use a per-user random salt and a password-hardening KDF supported by the eventual Workers runtime (for example PBKDF2 through Web Crypto with a reviewed work factor, or a reviewed compatible implementation). Benchmark and document the selected parameters before rollout.
- Because numeric PINs have low entropy, hashing alone is insufficient: apply per-account and per-source rate limits, progressive delays/temporary lockout, generic login errors, and monitoring.
- Keep any pepper only in server-side environment secrets; never put it in source, browser bundles, logs, or database rows.
- Do not silently change current PINs. Prepare a controlled migration/reset plan and notify the administrator before activation.
- Do not remove existing QR labels until the QR credential migration is designed. Current QR content may contain PIN information; replace it with revocable opaque QR tokens in a separately planned migration.

## 4. Authorization matrix (proposed)

| Capability | Anonymous | STAFF | MANAGER | ADMIN |
|---|---:|---:|---:|---:|
| Login | Yes | Yes | Yes | Yes |
| Read own profile/schedule | No | Yes | Yes | Yes |
| Submit own attendance punch | No | Yes | Yes | Yes |
| Read all employees/attendance | No | No | Scoped only | Yes |
| Create/update employees | No | No | No | Yes |
| Delete employee | No | No | No | Yes |
| Change office location/QR/system rules | No | No | No | Yes |
| Edit/delete attendance records | No | No | Explicitly scoped, if approved | Yes |
| Read private application settings | No | No | Minimum required | Yes |

All capabilities default to deny. The exact MANAGER scope must be approved before implementation. Staff identity for a punch must come from the authenticated session, not an arbitrary employee ID in the request body.

## 5. API contract target

Use explicit action dispatch with runtime schema validation and a stable response envelope:
- Success: `{ ok: true, data: ... }`
- Failure: `{ ok: false, error: { code: "...", message: "..." } }`

Required controls:
- An allowlist of supported actions; unknown actions return 400.
- Per-action input schemas, field length limits, enum validation, date/time validation, and JSON/body size caps.
- Server-side ownership and role checks for every read/write.
- Idempotency for offline attendance submissions using a unique client UUID plus authenticated employee identity.
- Do not accept arbitrary `key/value` writes or bulk object writes from the public API.
- Return only the minimum fields required by the current screen. Never return PIN hashes, PINs, session hashes, secrets, or raw internal errors.
- Use generic external error messages and log a correlation ID, not credentials or private attendance payloads.

## 6. Compatibility and rollout plan

### Phase A — staging foundation
1. Create a disposable staging database, separate from production Turso.
2. Add an isolated auth/session schema only in that staging database.
3. Add server-side session helpers and unit tests using synthetic accounts.
4. Add login/logout endpoints with rate limiting and cookie tests.
5. Keep legacy routes disabled in staging or behind a deny-by-default gate until every caller is migrated.

### Phase B — client integration
1. Replace localStorage session flags as an authentication mechanism with server session checks.
2. Keep local offline queue as an untrusted pending queue; require authenticated server acceptance on sync.
3. Reconcile the 15 main-app actions with explicit API handlers and role requirements.
4. Remove PIN fields from all general employee state responses; only accept PIN input on login or authorized credential reset.
5. Add tests for logout, expiry, revocation, cross-account access, CSRF, brute-force attempts, and offline replay.

### Phase C — separate data-model decision
1. Decide which of `absensi_store`, `karyawan/log_absensi`, or `allin_*` is canonical.
2. Build read-only export and reconciliation reports in staging.
3. Validate backups and restore to a separate test database.
4. Propose a one-time migration with row counts, checksums, rollback plan, and explicit owner approval.
5. Only then schedule production changes in a separate reviewed change set.

## 7. Staging-only environment requirements

Create separate preview secrets and separate database credentials:
- `STAGING_TURSO_DATABASE_URL`
- `STAGING_TURSO_AUTH_TOKEN`
- `STAGING_SESSION_PEPPER` (only if the reviewed credential design requires it)
- Any rate-limit storage binding/credentials required by the chosen platform.

Never reuse production credentials in staging. Never ask users to paste secret values into chat or commit them to GitHub. Configure secrets directly in the hosting provider's secret manager after the staging environment is created.

## 8. Acceptance criteria before calling the API safe

- Anonymous GET/POST/DELETE cannot read or mutate private data.
- Staff cannot enumerate employees or read another employee's attendance.
- Manager permissions match an explicitly approved scope.
- Admin-only operations reject staff/manager sessions.
- PINs and credential verifiers never appear in API responses or logs.
- Session expiry, logout, revocation, and CSRF tests pass.
- Login throttling works across multiple Workers instances (not process-local memory only).
- Offline queue replay is idempotent and tied to the authenticated employee.
- All existing client actions have validated request/response contract tests.
- Tests run only against disposable staging resources.

## 9. Not implemented

No code, schema, secrets, database, DNS, hosting configuration, or deployment was changed while preparing this proposal. No production or staging database was contacted. The proposal does not claim the current API is secure.


## 10. Staging implementation checkpoint (2026-12-02)

Added `lib/server-auth.ts` as an isolated set of server-side primitives:
- Opaque 256-bit random session tokens; only SHA-256 token hashes are stored.
- A dedicated `auth_sessions` table is created lazily only when a helper is called.
- Session expiry is 12 hours; logout revocation is supported.
- Session cookies are HttpOnly, Secure, SameSite=Lax, Path=/, and use the `__Host-` prefix.
- PIN hashing and verification use PBKDF2-HMAC-SHA-256 with a per-PIN random 16-byte salt and 210,000 iterations.
- A same-origin check helper is provided for state-changing cookie-authenticated routes.

**Important limitations / not yet production-ready:**
- No API route imports or calls these helpers yet; existing endpoints remain unchanged and must still be treated as unprotected.
- No login/logout endpoint has been connected because the canonical employee table and credential migration are not yet selected.
- The helper stores the role in the session at issuance. A future integration must also check current account status/role from the selected canonical user record, and revoke sessions when role or credentials change.
- Distributed rate limiting, login audit events, CSRF integration on every mutation route, and a Workers performance benchmark for PBKDF2 remain outstanding.
- No database was contacted and no table was created by this commit; schema creation is lazy and only occurs if a route calls the helper.
- No build, typecheck, or automated tests have been run. Do not treat this checkpoint as a completed or activated authentication system.
