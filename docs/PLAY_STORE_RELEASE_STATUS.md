# FAST ABSENSI PRO MFR — Android / Play Store release status

Last checked: 2026-12-02
Working branch: `staging`
Production branch `main` is intentionally untouched.

## Verified on staging

- TypeScript validation passes.
- Next.js production build passes.
- Cloudflare Pages compatibility build passes.
- PWA manifest, service worker, and 192px/512px icons are present.
- Latest successful build run: https://github.com/Faisal2504/absensi-neon/actions/runs/46836007770

## Current blockers — not release-ready

- No Android TWA project/configuration exists yet.
- No signed APK or Android App Bundle (AAB) exists; the successful CI run produced no downloadable Android artifact.
- No upload keystore or signing secrets are configured.
- The Cloudflare workflow only builds; it does not deploy the application.
- The live Pages URL and its API routes have not been verified end-to-end.
- Isolated Turso staging verification fails before connecting because the GitHub Actions `staging` environment lacks `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. Latest run: https://github.com/Faisal2504/absensi-neon/actions/runs/46836007750
- Employee PIN, QR, offline queue/sync, and generic data APIs still need a coordinated server-side authorization migration. Existing features must be preserved and tested; do not expose this app as production-ready before that work is complete.

## Exact staging database setup

In GitHub, open **Settings → Environments → staging** for this repository.

Add:
- Environment variable `TURSO_DATABASE_URL`: the approved isolated staging database URL using `libsql://` and host `fast-absensi-staging-faisal2504.aws-ap-southeast-1.turso.io`.
- Environment secret `TURSO_AUTH_TOKEN`: a token generated specifically for that isolated staging database.

Do not use a production database token. Do not paste tokens into chat, source files, commits, issues, or workflow logs. After saving these two values, rerun **Actions → Verify isolated Turso staging connection → Run workflow** on branch `staging`. The workflow only executes `SELECT 1`; it does not modify data.

## Android / Play Store release sequence

1. Complete the isolated staging DB check.
2. Deploy to a stable HTTPS Cloudflare Pages domain and verify live frontend/API behavior.
3. Migrate and test authorization for employee/admin/manager login, QR attendance, offline queue and sync without removing existing features.
4. Configure an Android Trusted Web Activity (TWA) wrapper for the stable HTTPS PWA. Do not replace this server-backed Next.js app with a static export.
5. Create and securely retain the Android upload keystore; configure signing secrets in GitHub Actions. Never commit the keystore or passwords.
6. Publish and verify `/.well-known/assetlinks.json` for the final package ID and signing certificate SHA-256 fingerprint.
7. Build a signed release AAB, install/test on Android devices, then complete Play Console listing, privacy policy, Data safety, content rating, target API and app-access declarations.

## Safety rules

- Keep all changes on `staging` until checks pass.
- Do not merge draft PR #2 into `main` during preparation.
- Do not point staging at production data.
- Never label the app APK/AAB or Play Store ready until a signed release artifact and live runtime are verified.
