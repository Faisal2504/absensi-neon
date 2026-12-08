# TiDB Serverless backup for Fast Absensi Pro MFR

## What this integration covers

The Pages Functions `/api/sync` state document is mirrored to TiDB. Existing Turso data remains primary when available. If Turso is unavailable, GET and POST use the last confirmed TiDB snapshot. When Turso becomes available again, GET compares timestamps and restores the newer TiDB snapshot into the existing `app_state` row.

This is a state-snapshot failover, not yet a physical replica of every independent table used by legacy endpoints such as `absensi_store`, `allin_employees`, or `allin_attendance`. Those tables need a separate schema-aware migration before claiming full database failover.

## Required TiDB instance

Create a TiDB Cloud Starter or Essential instance with a public endpoint. The `@tidbcloud/serverless` driver uses HTTP and is designed for Cloudflare Workers/Pages Edge runtime. The connection URL format is:

`mysql://USERNAME:PASSWORD@HOST/DATABASE`

Do not use a direct TCP MySQL connection URL, and do not commit credentials.

## Cloudflare Pages configuration

In Cloudflare Dashboard:

1. Open **Workers & Pages** → **absensi-neon** → **Settings** → **Environment variables**.
2. Add a secret named `TIDB_DATABASE_URL` to **Production** and, if used, **Preview**.
3. Set its value to the TiDB public connection URL above. Keep the existing `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` unchanged.
4. Trigger a new deployment so the Pages Functions runtime receives the secret.

## Verification

- Open `/api/tidb-status`. It should return `tidbConnected: true`.
- Open `/api/sync` while logged in to verify normal sync still works.
- The first successful sync GET seeds the TiDB snapshot from the existing Turso `app_state`.
- After a successful POST, `backupStatus: "synced"` confirms both writes completed.
- If Turso is unavailable and TiDB has a snapshot, `source: "tidb-failover"` indicates failover.

## Data safety

The integration never drops, truncates, renames, or bulk-overwrites existing Turso tables. It writes only the TiDB table `fast_absensi_state_backup` and the existing Turso `app_state` row. Test on Preview before enabling Production. This does not replace the existing encrypted Turso backup workflow.
