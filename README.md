This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Secure login and deployment

The production app requires Cloudflare Pages Functions with the `nodejs_compat` flag. GitHub Pages static hosting cannot run the login and session API routes. The repository's `wrangler.toml` configures this compatibility flag for deployment.

Configure these values as **runtime secrets** in the Cloudflare Pages project (and in `.env.local` for local development):

- `AUTH_SESSION_SECRET`: at least 32 characters, used to sign secure session cookies.
- `FAST_ABSENSI_ADMIN_PIN`: a case-sensitive admin password of at least 16 characters.
- `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`: server-side database credentials.

Do not use `NEXT_PUBLIC_` prefixes for credentials. Configure `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as GitHub Actions secrets for automatic deployment. The workflow deploys to the Cloudflare Pages project `absensi-neon`.

After deployment, rotate any employee PINs that used the old sample values and configure a Cloudflare rate-limiting rule for `POST /api/auth/login`.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

