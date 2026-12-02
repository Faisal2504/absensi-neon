import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const manifestPath = join(root, "public", "manifest.json");
const swPath = join(root, "public", "sw.js");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));

const fail = (message) => {
  console.error(`PWA verification failed: ${message}`);
  process.exitCode = 1;
};

if (manifest.name !== "Fast Absensi Pro MFR") fail("manifest name is incorrect");
if (manifest.display !== "standalone") fail("display must be standalone");
if (!manifest.start_url || !manifest.scope) fail("start_url and scope are required");

for (const [size, expected] of [["192x192", "fast-absensi-pro-mfr-192.png"], ["512x512", "fast-absensi-pro-mfr-512.png"]]) {
  const icon = manifest.icons?.find((item) => item.sizes === size && item.src === `/${expected}`);
  const file = join(root, "public", expected);
  if (!icon) fail(`manifest is missing the ${size} icon entry`);
  if (!existsSync(file)) fail(`icon file is missing: public/${expected}`);
  if (existsSync(file)) {
    const png = readFileSync(file);
    if (png.length < 24 || png.toString("hex", 0, 8) !== "89504e470d0a1a0a") {
      fail(`icon is not a valid PNG: public/${expected}`);
    } else {
      const width = png.readUInt32BE(16);
      const height = png.readUInt32BE(20);
      if (width !== Number(size.split("x")[0]) || height !== Number(size.split("x")[1])) {
        fail(`icon dimensions mismatch for public/${expected}: ${width}x${height}`);
      }
    }
  }
}

const sw = readFileSync(swPath, "utf8");
if (!sw.includes('url.pathname.startsWith("/api/")')) fail("service worker must bypass API routes");
if (!sw.includes('request.credentials === "include"')) fail("service worker must bypass credentialed requests");
if (!sw.includes("fast-absensi-mfr-")) fail("versioned app cache cleanup is missing");

if (!process.exitCode) console.log("PWA verification passed: manifest, icons, and sensitive-request cache bypass.");
