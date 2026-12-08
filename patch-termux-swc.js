const fs = require("fs");

// 1. Perbaiki loadWasm & loadBindings di Next.js
const swcFile = "node_modules/next/dist/build/swc/index.js";
let s = fs.readFileSync(swcFile, "utf8");

s = s.replace(/global\.__TERMUX_SWC_BINDINGS__\s*==\s*null/g, "bindings == null");

if (!s.includes("TERMUX_RESOLVE_WASM")) {
  s = s.replace(
    /let pkgPath = pkg;/,
    `let pkgPath = pkg === "@next/swc-wasm-nodejs" ? require.resolve("@next/swc-wasm-nodejs/wasm.js") : pkg; /* TERMUX_RESOLVE_WASM */`
  );
  s = s.replace(
    /if \(pkg === "@next\/swc-wasm-web"\) \{/,
    `if (bindings && bindings.default && !bindings.transformSync) { bindings = bindings.default; }\n            if (pkg === "@next/swc-wasm-web") {`
  );
}

const androidHook = `if (process.platform === "android") {
    /* TERMUX_ANDROID_USE_LOADWASM */
    return await loadWasm();
  }`;

const oldBlock = /if\s*\(process\.platform\s*===\s*"android"\)\s*\{[\s\S]*?\/\* TERMUX_ANDROID_[\s\S]*?\n  \}/;
if (oldBlock.test(s)) {
  s = s.replace(oldBlock, androidHook);
} else {
  s = s.replace(/((?:async\s+)?function\s+loadBindings\s*\([^)]*\)\s*\{)/, `$1\n  ${androidHook}`);
}
fs.writeFileSync(swcFile, s);

// 2. Batasi 1 worker build di next.config.mjs agar hemat RAM Android
const cfgFile = "next.config.mjs";
let cfg = fs.readFileSync(cfgFile, "utf8");
if (!cfg.includes("cpus:")) {
  cfg = cfg.replace(
    /(const nextConfig\s*=\s*\{)/,
    `$1\n  experimental: { cpus: 1 },`
  );
  fs.writeFileSync(cfgFile, cfg);
}
console.log("Patch WASM & single-worker siap:", s.includes("TERMUX_RESOLVE_WASM"));
