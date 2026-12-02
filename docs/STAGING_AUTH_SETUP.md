# FAST ABSENSI server authentication (staging)

Privileged Admin and Manager login now uses server-side PIN verification and an HttpOnly session cookie.

## Required staging environment variables

Set these only in the **runtime environment of the staging deployment** (for example, the Vercel Preview/Staging environment if that is where this branch is deployed). GitHub Actions secrets alone are not sufficient unless the deployment workflow explicitly maps them into the deployed runtime:

- `FAST_ABSENSI_ADMIN_PIN_HASH`
- `FAST_ABSENSI_MANAGER_PIN_HASH`

Each value must use this format:

`pbkdf2-sha256$210000$BASE64URL_SALT$BASE64URL_DERIVED_KEY`

Run `node scripts/generate-auth-hash.mjs` from the repository root on your own computer to generate the two hashes. Use a unique random 16-byte salt per PIN and PBKDF2-HMAC-SHA256 with 210,000 iterations and a 32-byte output. Copy each hash directly into the matching runtime environment variable for the staging deployment. Do not commit hashes to Git, and do not place PINs in source code or logs.

The login API intentionally returns HTTP 503 when the role hash is not configured. This is fail-closed behavior; there are no default Admin or Manager PINs.

## Endpoints

- `POST /api/auth/login` with JSON `{"role":"ADMIN"|"MANAGER","pin":"..." }`
- `GET /api/auth/session` to validate the HttpOnly session
- `POST /api/auth/logout` to revoke the session

Sessions expire after 12 hours. The session table is created lazily in the configured Turso database. This creates only the `auth_sessions` table and does not alter attendance tables or existing attendance records.

## Important scope

This is the privileged login foundation only. The attendance API and employee login still require their separate authorization and data-contract migration before production release. Do not deploy this branch to production yet.
