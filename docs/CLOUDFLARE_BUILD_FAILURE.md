# Cloudflare staging build verification — 2026-12-02

Branch: `staging`
Verified commit: `38ea8368010c4d1628f7899f08375db73e950bb4`
GitHub Actions run: https://github.com/Faisal2504/absensi-neon/actions/runs/46834447891

## Latest verified result

The complete staging verification workflow passed on the current staging commit:

- Dependency installation: passed.
- TypeScript check (`npx tsc --noEmit`): passed.
- Next.js production build (`npm run build`): passed.
- Cloudflare Pages compatibility build (`npm run pages:build`): passed.

The earlier Pages adapter build failed on `async_hooks` while using `@cloudflare/next-on-pages@1.13.4`. Staging was updated to `@cloudflare/next-on-pages@1.13.7`, which includes the upstream fix for that bundling issue. The latest successful run verifies that the adapter build now completes.

## Important distinction: build is not deployment

A successful `pages:build` job only proves that the repository can generate the Cloudflare Pages output. It does not publish a Cloudflare deployment or prove that the live URL, runtime bindings, database, or API routes work.

The repository workflow currently runs validation only. It does not run `wrangler pages deploy`. No successful Cloudflare deployment or staging runtime test has been verified in this workflow.

## Adapter lifecycle

`@cloudflare/next-on-pages` is deprecated/archived and should be treated as a temporary compatibility path. Cloudflare recommends Vinext for new projects and OpenNext as the adapter for existing Next.js projects. Current OpenNext Cloudflare documentation supports Next.js 15 and 16, not Next.js 14. A move to OpenNext therefore needs a separately tested framework upgrade and must not be mixed into this staging fix.

## Release blockers — preserve existing features

- `/api/absen` currently exposes generic read/write/delete operations without session/role authorization.
- `/api/karyawan` returns PIN fields and has default demo accounts.
- `/api/all-in` exposes PIN-bearing employee records and seeds a predictable admin PIN.
- Employee login, QR, offline queue, and sync need a coordinated server-side authorization migration; do not lock routes blindly or remove compatibility.
- The privileged session helper uses the general `getDb()` connection. Do not invoke it until a dedicated staging Turso database is verified separately from production.
- Runtime environment variables for staging auth and Turso must be set on the actual staging deployment, not only in GitHub Actions.
- A read-only staging Turso verification was attempted from the `staging` branch. It failed before connecting because the GitHub Actions `staging` environment did not provide `TURSO_DATABASE_URL` or `TURSO_AUTH_TOKEN`. No database was contacted or modified. Add the isolated staging database URL as an environment variable and its token as an environment secret before any DB-backed runtime tests.
- The app still needs a real staging deployment and end-to-end runtime tests before it can be called production-ready.
- Android packaging requires a stable HTTPS staging origin and a repeatable signing setup. Do not publish an APK that points to an unverified or production backend.

No production database, production environment, DNS, deployment, or `main` branch was changed by this verification.
