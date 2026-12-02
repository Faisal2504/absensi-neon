# Cloudflare Workers staging preparation

## Current repository baseline

- Next.js: 14.2.18
- Existing hosting: Vercel (keep unchanged)
- Existing Cloudflare Pages configuration: `wrangler.toml` currently points to `@cloudflare/next-on-pages`
- Tigris adapter: server-side helper in `lib/tigris.ts`, not wired to attendance routes
- Staging branch: `workers-staging-prep`

## Important adapter decision (2026-12-02)

Do not blindly replace the current Pages configuration with OpenNext.

Cloudflare currently recommends vinext as the default Next.js path on Workers. Its migration guide says vinext aims to support Next.js 14 and later and instructs projects to run `npx vinext check` before migration. Vinext is still in beta, so compatibility must be evaluated against this application before adoption.

The current OpenNext for Cloudflare documentation says supported Next.js versions are Next.js 16 and the latest minor of Next.js 15; Next.js 14 is no longer supported because it has reached end of life. Therefore, OpenNext is not an automatic safe fallback for this repository's Next.js 14.2.18 baseline.

## Safe next steps

1. Keep this work on `workers-staging-prep`; do not merge into `main` or deploy.
2. Run a read-only compatibility assessment from a clean checkout of this branch:
   `npx vinext check`
3. Review all reported compatibility gaps, especially App Router, route handlers, middleware, auth/session behavior, image/font handling, and runtime dependencies.
4. Do not run `vinext init`, upgrade Next.js/React, or replace `wrangler.toml` until the check output and dependency/runtime audit have been reviewed.
5. If the app cannot pass a safe compatibility review, keep Vercel as production and evaluate a separately maintained supported Next.js upgrade path before attempting Workers.
6. Only after approval, add Workers configuration and a staging-only build workflow. No deployment is part of this preparation.

## Data and security guardrails

- Do not modify `main`, Vercel production settings, production Turso credentials/schema/data, DNS, or existing production deployments.
- Do not add Tigris credentials to Git, source files, `wrangler.toml`, browser variables, or chat.
- Keep the Tigris bucket private and use only harmless dummy files for staging tests.
- Do not connect real employee photos, selfies, attendance records, or personal data to staging.
- Do not expose a diagnostic endpoint until authentication and authorization contracts have been reviewed.

## Official references

- Cloudflare Next.js / vinext guide: https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- Cloudflare OpenNext guide: https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/
- OpenNext Cloudflare supported versions: https://opennext.js.org/cloudflare
