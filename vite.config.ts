import { defineConfig } from "vite";
import vinext from "vinext";

/**
 * Staging-only Vinext configuration.
 *
 * Keep next.config.mjs untouched for the existing Next.js/Vercel workflow.
 * Vinext currently reports the legacy server-only async_hooks Webpack alias
 * as partial support; verify that dependency path during the first Vite build.
 *
 * Do not add the Cloudflare Vite plugin or deployment config until the
 * React/Vinext version compatibility has been resolved and reviewed.
 */
export default defineConfig({
  plugins: [vinext()],
});
