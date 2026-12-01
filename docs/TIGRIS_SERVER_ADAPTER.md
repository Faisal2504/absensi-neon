# Tigris staging adapter

This change adds a server-side S3-compatible adapter for the private Tigris staging bucket.

## Scope and safety

- This adapter is not wired to attendance/photo UI or public API routes yet.
- It does not read, write, or migrate Turso data.
- It does not make the bucket public.
- It accepts object keys only under `attendance/`.
- Upload helper limit is 10 MiB per object.
- No credentials belong in source code, GitHub, client-side variables, or chat.

## Runtime environment variables

Configure these on the **Cloudflare staging project only**:

| Variable | Value |
|---|---|
| `TIGRIS_STORAGE_ENDPOINT` | `https://t3.storage.dev` |
| `TIGRIS_STORAGE_REGION` | `auto` |
| `TIGRIS_STORAGE_BUCKET` | `fast-absensi-staging` |
| `TIGRIS_STORAGE_ACCESS_KEY_ID` | Access Key ID from the bucket-scoped Tigris key |
| `TIGRIS_STORAGE_SECRET_ACCESS_KEY` | Secret Access Key from that same key |

Mark both credential values as encrypted/secret in the Cloudflare dashboard. Do not add them as `NEXT_PUBLIC_*` variables. Do not put them in `wrangler.toml`.

The production Vercel project and production environment must not receive these staging credentials.

## Adapter API

Import from `@/lib/tigris` in server-only route handlers or server modules:

- `checkTigrisConnection()` — sends a bucket HEAD request.
- `putTigrisObject({ key, body, contentType })` — uploads a byte array.
- `getTigrisObject(key)` — retrieves an object response.
- `deleteTigrisObject(key)` — deletes an object.

Object keys must start with `attendance/`. Generate random keys on the server; never accept a client-supplied storage path as authorization.

## Before app integration

1. Confirm Cloudflare staging environment variables are saved.
2. Run dependency installation and TypeScript/build checks in a staging checkout.
3. Add a protected staging-only diagnostic route only after the app's authentication and authorization contract is verified.
4. Test upload, read-back checksum, and delete using a harmless dummy file.
5. Confirm the bucket remains private and no employee records or real selfies are used.
6. Only then design the authenticated employee-photo/document workflow.

No deployment, production credential change, production database change, or data migration is part of this adapter commit.
