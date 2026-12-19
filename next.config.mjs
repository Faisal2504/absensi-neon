/** @type {import("next").NextConfig} */
const configuredBuildVersion = (process.env.NEXT_PUBLIC_BUILD_VERSION || "").trim();
const configuredVersionNumber = configuredBuildVersion.match(
  /^(?:ENGINE V\.)?(\d+(?:\.\d+)*)(?:-FAB)?$/i
)?.[1];
const commitRef = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA || "";
const commitSuffix = /^[0-9a-f]{8,}$/i.test(commitRef)
  ? parseInt(commitRef.slice(-8), 16).toString()
  : "";
const buildVersionNumber =
  configuredVersionNumber || (commitSuffix ? `1.0.0.${commitSuffix}` : "1.0.0.1");

const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_BUILD_VERSION: buildVersionNumber,
  },
  images: {
    unoptimized: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
