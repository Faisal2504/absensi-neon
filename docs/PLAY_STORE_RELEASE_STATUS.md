# FAST ABSENSI PRO MFR — Android / Play Store release status

Last checked: 2026-12-02
Working branch: `staging`

## Verified

- The Next.js application passes TypeScript validation.
- The Next.js production build passes.
- The Cloudflare Pages compatibility build passes.
- The PWA manifest and service worker are present.
- The application icon references the existing 192px/512px PNG assets.
- The staging verification workflow is green on the latest staging commit.

Latest verification: https://github.com/Faisal2504/absensi-neon/actions/runs/46835426651

## Not yet release-ready

- There is no Android project or Capacitor/TWA configuration in this repository.
- No signed APK or Android App Bundle (AAB) has been built.
- No Android upload/signing keystore is configured for a release build.
- The Cloudflare Pages build workflow validates output; it does not deploy the site.
- The production/staging runtime URL and server API behavior have not been verified end-to-end.
- The isolated Turso staging verification currently fails before connecting because the GitHub Actions `staging` environment has no `TURSO_DATABASE_URL` variable and `TURSO_AUTH_TOKEN` secret.
- The existing employee PIN, QR, offline-sync and generic data APIs still need a coordinated server-side authorization migration. Do not expose the app as production-ready until this is completed and tested.

## Required release sequence

1. Configure the GitHub Actions `staging` environment with the approved isolated staging database URL and a token for that database only. Never put tokens in source code, commits, issues, logs, or chat.
2. Deploy the staging web application to a stable HTTPS Cloudflare Pages domain and verify the live app and API routes.
3. Complete the authentication and API authorization migration against the isolated staging database; test employee/admin/manager flows, QR attendance, offline queue and synchronization without removing existing features.
4. Choose and configure an Android Trusted Web Activity (TWA) wrapper for the stable HTTPS PWA. A static WebView/Capacitor export is not a safe substitute for this server-backed Next.js application.
5. Create and securely retain the Android upload keystore. Configure the signing secrets in GitHub Actions; never commit the keystore or passwords.
6. Publish the matching `/.well-known/assetlinks.json` using the final Android package ID and SHA-256 certificate fingerprint, then verify full-screen TWA launch.
7. Build and test a signed release AAB (the normal Google Play upload format), install/test on real Android devices, and complete Play Console store listing, privacy policy, data safety, content rating, target API and app access declarations.

## Safety rules

- Keep all work on `staging` until checks pass.
- Do not merge the draft staging PR into `main` as part of this preparation.
- Do not point staging at the production database.
- Do not claim an APK/AAB or Play Store submission is ready until a signed release artifact and the live app have both been verified.
