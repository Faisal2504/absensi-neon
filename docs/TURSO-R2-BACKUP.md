# Turso → Cloudflare R2 backup

This workflow is additive: it does not modify application routes, login, attendance writes, or the existing Turso connection. It exports the production database every six hours, encrypts the SQL stream before writing it to disk, uploads the encrypted archive and SHA-256 checksum to a private R2 bucket, and keeps a 30-day GitHub Actions artifact as a second copy.

## GitHub environment

Use the existing GitHub Actions environment named `production`.

### Environment variables

- `TURSO_DATABASE_URL`: production Turso URL. The workflow refuses to export unless its hostname matches the production hostname currently recorded in the repository's backup workflow.
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare account ID.
- `R2_BUCKET_NAME`: private R2 bucket name.

### Environment secrets

- `BACKUP_ENCRYPTION_KEY`: strong unique passphrase. Keep a recovery copy in a password manager/offline vault. If it is lost, backups cannot be decrypted.
- `R2_ACCESS_KEY_ID`: R2 S3 API Access Key ID.
- `R2_SECRET_ACCESS_KEY`: R2 S3 API Secret Access Key.

The R2 credentials should be scoped to this one bucket with Object Read & Write only. Never use a Cloudflare Global API key. Never commit credentials or encryption keys to Git.

## Cloudflare R2 setup

1. Create a bucket such as `absensi-neon-backups`.
2. Keep public access disabled and do not connect a public custom domain.
3. Create an R2 S3 API token scoped only to this bucket with Object Read & Write permissions.
4. Put the resulting Access Key ID and Secret Access Key in the GitHub `production` environment secrets.
5. Add the Account ID and bucket name as the environment variables above.
6. Confirm the production Turso URL and backup passphrase exist in the same environment.
7. Run **Actions → Turso encrypted backup to Cloudflare R2 → Run workflow** manually once.
8. Confirm the encrypted object and matching `.sha256` object appear under `turso/production/` in the R2 bucket.

## Schedule and retention

- Runs every six hours (UTC).
- Each archive is uniquely timestamped.
- GitHub Actions retains the secondary copy for 30 days.
- This workflow does not delete R2 objects. Configure an R2 lifecycle policy only after deciding retention. Recommended starting policy: retain at least 30 days of six-hour backups and 12 monthly restore points, subject to storage budget.

## Encryption and recovery

The workflow reuses the existing backup format: OpenSSL AES-256-CBC with PBKDF2 (600,000 iterations). SHA-256 checks accidental corruption; it is not an authenticity/MAC tag. Protect the R2 write credentials and GitHub environment secrets. A later hardening change should migrate to an authenticated-encryption format and test the restore process.

Never test restore against production. Download an archive, verify its checksum, decrypt it in a secure environment, restore it to a separate staging Turso database, and validate schema, row counts, and application read/write behavior before planning any production recovery.

The workflow needs the Turso CLI to be authenticated. If the runner reports that it is not logged in, add a dedicated Turso CLI login step using a least-privilege Turso platform token as a GitHub environment secret; do not print the token in logs.
