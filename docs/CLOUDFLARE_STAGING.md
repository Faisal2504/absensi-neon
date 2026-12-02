# Cloudflare staging branch

This branch is an isolated preview target for the FAST ABSENSI PRO MFR Cloudflare Pages project.

- Production branch remains `main`.
- Staging source is `feature/fast-absensi-api-compatibility` at commit `0ea92c3a8f966ed265b7858ee0339a3411c852d3`.
- Do not promote this branch to production until authentication, attendance API authorization, staging database isolation, and end-to-end tests are complete.
- Configure the Cloudflare Pages preview build command and output directory to match the repository's Cloudflare adapter setup.
