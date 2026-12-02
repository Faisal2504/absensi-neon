# Tigris staging storage setup
## FAST ABSENSI PRO MFR

Status: staging bucket is reported as created by the owner. This document is preparation only; it does not connect credentials, deploy code, or change production.

## Resource
- Provider: Tigris Object Storage (S3-compatible)
- Endpoint: https://t3.storage.dev
- Region/signing region: auto
- Expected staging bucket: fast-absensi-staging
- Access: private
- Object prefix suggestion: attendance/ (object storage prefixes are logical; a folder UI entry is not required)

## Credentials
Create a NEW access key after confirming the staging bucket name. The Access Key ID previously pasted into chat should not be reused; revoke it if it is no longer needed. Scope the new key only to fast-absensi-staging with ReadWrite/Editor permissions as supported by the Tigris console. Do not grant organization-wide admin permissions.

The secret is displayed only at creation. Store it only in the target server's secret manager. Never commit credentials to Git, put them in frontend variables, or send them in chat.

## Future server environment variables
Use server-side secrets only:
- TIGRIS_STORAGE_ACCESS_KEY_ID
- TIGRIS_STORAGE_SECRET_ACCESS_KEY
- TIGRIS_STORAGE_BUCKET=fast-absensi-staging
- TIGRIS_STORAGE_ENDPOINT=https://t3.storage.dev
- TIGRIS_STORAGE_REGION=auto

## Storage design
- Keep the bucket private.
- Store selfie/photo files and supporting binary assets in Tigris.
- Store only metadata and opaque object keys in the database.
- Never return raw object-store credentials to the browser.
- Authorize upload/download on the server and validate session, employee ownership, MIME type, extension, and maximum size.
- Use short-lived presigned URLs only after authorization and validation.
- Use random object keys; do not include employee PINs or sensitive personal details in object names.
- Test using dummy files and dummy records only.

## Existing application findings (must be addressed before production)
- The current Next.js project uses @libsql/client and contains multiple API patterns. The existing app/page.tsx action contract must be reconciled with app/api/absen/route.ts and app/api/all-in/route.ts before storage upload features are connected.
- app/api/all-in/route.ts currently creates a separate allin_* schema and includes pin_code in employee reads. Do not connect this route to real employee data until authentication, authorization, and PIN handling are reviewed.
- The current code does not yet contain a verified Tigris storage adapter.
- No production database, Vercel project, DNS, or main branch may be changed as part of staging preparation.

## Safe rollout sequence
1. Confirm exact bucket name and private access.
2. Create a new bucket-scoped key and store it in server secrets.
3. Implement a small server-only Tigris adapter on cloudflare-preparation.
4. Test upload, download, delete, MIME/size rejection, and unauthorized access using dummy files.
5. Reconcile and test the app API contract separately.
6. Use a separate Turso staging database and a non-production deployment for end-to-end testing.
7. Request explicit approval before any production migration or routing change.
