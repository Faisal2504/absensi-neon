# Cloudflare staging build failure — 2026-12-02

Branch: `staging`  
Failing commit: `403f3cb0fdb1e44d73dc4f24e696b21282ca81f2`  
GitHub Actions run: https://github.com/Faisal2504/absensi-neon/actions/runs/46834021400

## Verified result

- `npm install --no-audit --no-fund`: passed.
- `npx tsc --noEmit`: passed.
- `npm run build` (Next.js): passed.
- `npm run pages:build` (Cloudflare Pages adapter): failed.

The adapter failure is reproducible after Next.js compilation and Vercel output generation. esbuild reports:

```text
Could not resolve "async_hooks"
The package "async_hooks" wasn't found on the file system but is built into node.
```

The failing toolchain resolved Vercel CLI 68.2.0 at build time. At the failing commit, the repo pinned `@cloudflare/next-on-pages@1.13.4`, used Next.js 14.2.18, and had `nodejs_compat` with compatibility date 2024-09-23. A later staging-only commit updates the adapter to 1.13.7.

## Interpretation

This is an adapter/toolchain packaging failure, not a TypeScript error or a failure in the ordinary Next.js production build. Do not remove the `async_hooks` alias from `next.config.mjs` as a blind workaround.

The upstream next-on-pages fix for this exact `async_hooks` bundling error was released in 1.13.6 (mark `async_hooks` as external). Staging has therefore been updated to 1.13.7, which includes that fix. This is a targeted compatibility test only: the package is now deprecated/archived, so it is not a durable long-term platform strategy.

The Cloudflare documentation now recommends Vinext for new projects and documents OpenNext as the maintenance adapter for existing Next.js projects. Current OpenNext Cloudflare documentation supports Next.js 15 and 16, not Next.js 14. Therefore the current Next 14 app cannot be moved directly to OpenNext without a separately tested framework upgrade.

## Safe next plan

1. Keep this failure visible; do not mark the Pages build green.
2. In a separate branch, test the narrow Vercel CLI pin workaround against the current Pages adapter. Do not modify production.
3. In a separate migration branch, upgrade Next.js to a patched supported line and validate the app before switching adapters. Next.js 14.2.35 is the patched 14.x line listed in current security guidance; OpenNext requires moving to supported Next.js 15 or 16.
4. Evaluate OpenNext on Cloudflare Workers separately from Pages. Preserve the current Pages branch until a full preview and API test pass.
5. Do not configure database bindings or run auth/session tests until staging secrets are verified as separate from production.

## Security and application blockers remain

- `/api/absen` currently exposes generic read/write/delete operations without session/role authorization.
- `/api/karyawan` returns PIN fields and has default demo accounts.
- `/api/all-in` exposes PIN-bearing employee records and seeds a predictable admin PIN.
- Main UI still contains PIN-bearing client-side state and QR generation paths; migrate the full login/QR flow before removing compatibility.
- The existing privileged session helper uses the general `getDb()` connection and must not be invoked until a dedicated staging Turso database is verified.

No production database, production environment, DNS, deployment, or `main` branch was changed by this audit.
