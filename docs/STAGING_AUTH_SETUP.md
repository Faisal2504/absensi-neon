# FAST ABSENSI server authentication (staging)

Privileged Admin and Manager login now uses server-side PIN verification and an HttpOnly session cookie.

## Required staging environment variables

Set these only in the staging deployment environment:

- `FAST_ABSENSI_ADMIN_PIN_HASH`
- `FAST_ABSENSI_MANAGER_PIN_HASH`

Each value must use this format:

`pbkdf2-sha256$210000$BASE64URL_SALT$BASE64URL_DERIVED_KEY`

Use a unique random 16-byte salt per PIN and PBKDF2-HMAC-SHA256 with 210,000 iterations and a 32-byte output. Do not use the PIN itself as the hash, do not commit hashes to Git, and do not place PINs in source code or logs.

The login API intentionally returns HTTP 503 when the role hash is not configured. This is fail-closed behavior; there are no default Admin or Manager PINs.

## Endpoints

- `POST /api/auth/login` with JSON `{"role":"ADMIN"|"MANAGER","pin":"..." }`
- `GET /api/auth/session` to validate the HttpOnly session
- `POST /api/auth/logout` to revoke the session

Sessions expire after 12 hours. The session table is created lazily in the configured Turso database. This creates only the `auth_sessions` table and does not alter attendance tables or existing attendance records.

## Important scope

This is the privileged login foundation only. The attendance API and employee login still require their separate authorization and data-contract migration before production release. Do not deploy this branch to production yet.
