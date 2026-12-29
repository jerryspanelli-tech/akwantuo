#!/usr/bin/env node
// Usage (from the repo root):  node tools/startup-fixes/apply-startup-fixes.mjs [--dry-run]
// Applies the startup fixes from docs/audit/AUDIT_REPORT.md. ALL-OR-NOTHING: if any edit does not match
// the current code exactly once, nothing is written. Work on a new git branch, never on main.
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const root = resolve(args.find((a) => !a.startsWith("--")) ?? process.cwd());
const failures = [];
const changes = [];

function countMatches(text, find) {
  if (typeof find === "string") return text.split(find).length - 1;
  return (text.match(new RegExp(find.source, find.flags.includes("g") ? find.flags : find.flags + "g")) || []).length;
}
function patchText(label, text, steps) {
  let out = text;
  for (const [name, find, replacement] of steps) {
    const n = countMatches(out, find);
    if (n !== 1) { failures.push(`${label}: "${name}" matched ${n} times (expected exactly 1)`); continue; }
    out = out.replace(find, typeof replacement === "function" ? replacement : () => replacement);
    changes.push(`${label}: ${name}`);
  }
  return out;
}
function readRepo(rel) {
  const file = join(root, rel);
  if (!existsSync(file)) { failures.push(`${rel}: file not found (run this from the repo root)`); return null; }
  return readFileSync(file, "utf8");
}

// ---------------------------------------------------------------- main.ts
const MAIN = "apps/game/src/playcanvas/main.ts";
const mainText = readRepo(MAIN);
const hardening = `
// --- Startup hardening (audit items 1 and 2) ---------------------------------------------
// Decoders and large models load from this site first. The original public copies are the fallback,
// so the game still works before the local files are added. Run "npm run fetch:vendor" once to add them.
const REMOTE_ASSETS = {
  meshopt: "https://cdn.jsdelivr.net/npm/meshoptimizer@1.0.1/meshopt_decoder.mjs",
  basisGlue: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.js",
  basisWasm: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.wasm",
  basisFallback: "https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.js",
  sportsCar: "https://tevy.dev/models/supercar/v2/lod1.glb",
  villa: "https://3dcms.info/assets/92852945-ae62-45b6-82ff-6bcb7ab3ae8b.glb",
  apartment: "https://3dcms.info/assets/9c220afa-fa70-41fb-8ffa-fc5c9c1c3908.glb"
} as const;
type VendorKey = keyof typeof REMOTE_ASSETS;
type VendorUrls = Record<VendorKey, string>;
const LOCAL_ASSETS: VendorUrls = {
  meshopt: "/vendor/meshopt_decoder.mjs",
  basisGlue: "/vendor/basis/basis.wasm.js",
  basisWasm: "/vendor/basis/basis.wasm.wasm",
  basisFallback: "/vendor/basis/basis.js",
  sportsCar: "/assets/vehicles/supercar-lod1.glb",
  villa: "/assets/buildings/east-legon-villa.glb",
  apartment: "/assets/buildings/accra-mixed-use-apartment.glb"
};

async function localIfPresent(local: string, remote: string): Promise<string> {
  try {
    const response = await fetch(local, { method: "HEAD", cache: "no-cache" });
    const type = response.headers.get("content-type") ?? "";
    if (response.ok && !type.includes("text/html")) return local;
  } catch {
    // Fall back to the remote copy below.
  }
  return remote;
}
async function resolveVendorUrls(): Promise<VendorUrls> {
  const keys = Object.keys(REMOTE_ASSETS) as VendorKey[];
  const urls = await Promise.all(keys.map((key) => localIfPresent(LOCAL_ASSETS[key], REMOTE_ASSETS[key])));
  const result = {} as VendorUrls;
  keys.forEach((key, index) => { result[key] = urls[index]; });
  return result;
}

function supportsRendering(): boolean {
  if ("gpu" in navigator) return true;
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}
function ensureRetryButton(): void {
  if (!loading || loading.querySelector("#loading-retry")) return;
  const retry = document.createElement("button");
  retry.id = "loading-retry";
  retry.type = "button";
  retry.textContent = "Retry";
  retry.style.cssText = "margin-top:16px;padding:12px 28px;border:0;border-radius:999px;font:inherit;font-weight:700;background:#e6b84a;color:#14251f;cursor:pointer";
  retry.addEventListener("click", () => window.location.reload());
  loading.appendChild(retry);
}
function showStartupFailure(message: string): void {
  loading?.classList.remove("done");
  if (loadingMessage) loadingMessage.textContent = message;
  ensureRetryButton();
}
const slowStartTimer = window.setTimeout(() => {
  if (document.documentElement.dataset.akwantuoPlayCanvasReady !== "true") {
    if (loadingMessage) loadingMessage.textContent = "Still loading. Your connection may be slow. You can wait or retry.";
    ensureRetryButton();
  }
}, 25000);
`;

const mainPatched = mainText === null ? null : patchText(MAIN, mainText, [
  ["render check + local-first asset URLs at start of boot", "async function boot() {",
    'async function boot() {\n  if (!supportsRendering()) {\n    throw new Error("This browser cannot run the 3D world. Update your browser, close other tabs or turn off Low Power Mode, then retry.");\n  }\n  const vendor = await resolveVendorUrls();'],
  ["decoder URLs", /meshoptInitialize\(\{ url: "https:\/\/cdn\.jsdelivr\.net[^\n]*\n\s*basisInitialize\(\{[\s\S]*?numWorkers: 1\s*\n\s*\}\);/,
    'meshoptInitialize({ url: vendor.meshopt });\n  basisInitialize({\n    glueUrl: vendor.basisGlue,\n    wasmUrl: vendor.basisWasm,\n    fallbackUrl: vendor.basisFallback,\n    numWorkers: 1\n  });'],
  ["sports car URL", '"https://tevy.dev/models/supercar/v2/lod1.glb"', "vendor.sportsCar"],
  ["villa URL", '"https://3dcms.info/assets/92852945-ae62-45b6-82ff-6bcb7ab3ae8b.glb"', "vendor.villa"],
  ["apartment URL", '"https://3dcms.info/assets/9c220afa-fa70-41fb-8ffa-fc5c9c1c3908.glb"', "vendor.apartment"],
  ["remove early 'ready' message and 400 ms hide",
    /loadingMessage && \(loadingMessage\.textContent = "Ready[^"]*"\);\s*\n\s*window\.setTimeout\(\(\) => loading\?\.classList\.add\("done"\), 400\);\s*\n/, ""],
  ["hold the loading screen until the player and car are ready", 'document.documentElement.dataset.akwantuoWorldSlice = "osu-labadi-prototype";',
    'document.documentElement.dataset.akwantuoWorldSlice = "osu-labadi-prototype";\n  window.clearTimeout(slowStartTimer);\n  // The world is playable now. Keep the loading screen until the player and car finish downloading (8 s cap),\n  // so players never see an empty world with models popping in.\n  loadingMessage && (loadingMessage.textContent = "Loading the player and vehicle…");\n  await Promise.race([\n    Promise.allSettled([playerAssetPromise, sportsCarAssetPromise]),\n    new Promise<void>((resolve) => window.setTimeout(resolve, 8000))\n  ]);\n  loadingMessage && (loadingMessage.textContent = "Ready — welcome to Accra.");\n  window.setTimeout(() => loading?.classList.add("done"), 300);'],
  ["failure screen with Retry", /boot\(\)\.catch\(\(error\) => \{[\s\S]*?\n\}\);/,
    'boot().catch((error: unknown) => {\n  console.error("AKWANTUO PlayCanvas startup failed", error);\n  window.clearTimeout(slowStartTimer);\n  const detail = error instanceof Error ? error.message : "";\n  showStartupFailure(detail.startsWith("This browser") ? detail : "The world could not start. Check your connection and retry.");\n  document.documentElement.dataset.akwantuoPlayCanvasReady = "false";\n});'],
  ["reusable colours (no new objects every frame)", "let lastReportedRoadChunkCount = -1;",
    "let lastReportedRoadChunkCount = -1;\n  const ambientTint = new Color();\n  const skyTint = new Color();"],
  ["ambient light reuses one Color", /app\.scene\.ambientLight = new Color\(\s*\n(\s*)0\.035/,
    (_m, indent) => `app.scene.ambientLight = ambientTint.set(\n${indent}0.035`],
  ["sky colour reuses one Color", "camera.camera.clearColor = new Color(", "camera.camera.clearColor = skyTint.set("],
  ["add startup helpers", 'const notice = document.querySelector<HTMLElement>("#notice");',
    'const notice = document.querySelector<HTMLElement>("#notice");\n' + hardening]
]);

// ------------------------------------------------------- apps/game/package.json
const PKG = "apps/game/package.json";
const pkgText = readRepo(PKG);
let pkgPatched = null;
if (pkgText !== null) {
  const pkg = JSON.parse(pkgText);
  if (!pkg.scripts || typeof pkg.scripts.prebuild !== "string" || !pkg.scripts.prebuild.includes("ara3d")) {
    failures.push(`${PKG}: scripts.prebuild is not the expected ara3d command, so it was not replaced`);
  } else {
    pkg.scripts.prebuild = "node scripts/prepare-player-glb.mjs";
    pkg.scripts["fetch:vendor"] = "node scripts/fetch-vendor-assets.mjs";
    pkgPatched = JSON.stringify(pkg, null, 2) + "\n";
    changes.push(`${PKG}: prebuild uses prepare-player-glb.mjs; added fetch:vendor`);
  }
}

// ------------------------------------------------------------------ vercel.json
const VJ = "vercel.json";
const vjText = readRepo(VJ);
let vjPatched = null;
if (vjText !== null) {
  const vj = JSON.parse(vjText);
  const headers = Array.isArray(vj.headers) ? vj.headers : [];
  const playerRule = headers.find((h) => h.source === "/assets/characters/generated/player.glb");
  if (!playerRule) failures.push(`${VJ}: the player.glb cache rule was not found`);
  else {
    // Revalidate instead of caching for a year under a fixed filename.
    playerRule.headers = playerRule.headers.map((h) => h.key === "Cache-Control" ? { key: "Cache-Control", value: "public, max-age=0, must-revalidate" } : h);
    changes.push(`${VJ}: player.glb is revalidated instead of cached for a year`);
  }
  const before = headers.length;
  vj.headers = headers.filter((h) => h.source !== "/akwantuo-male.glb" && h.source !== "/akwantuo-female.glb");
  if (vj.headers.length !== before) changes.push(`${VJ}: removed rules for akwantuo-male.glb and akwantuo-female.glb (files do not exist)`);
  if (!vj.headers.some((h) => h.source === "/(.*)")) {
    vj.headers.push({ source: "/(.*)", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }
    ] });
    changes.push(`${VJ}: added X-Content-Type-Options and Referrer-Policy headers`);
  }
  if (!Array.isArray(vj.redirects)) vj.redirects = [];
  if (!vj.redirects.some((r) => r.source === "/")) {
    vj.redirects.push({ source: "/", destination: "/playcanvas.html", permanent: false });
    changes.push(`${VJ}: real redirect from / to /playcanvas.html`);
  }
  vjPatched = JSON.stringify(vj, null, 2) + "\n";
}

// ----------------------------------------------------------------------- write
const newFiles = [
  "apps/game/scripts/prepare-player-glb.mjs",
  "apps/game/scripts/fetch-vendor-assets.mjs"
];
for (const rel of newFiles) {
  const dest = join(root, rel);
  if (existsSync(dest)) failures.push(`${rel}: already exists, not overwritten`);
  else changes.push(`${rel}: new file`);
}

console.log(changes.map((c) => "  + " + c).join("\n"));
if (failures.length) {
  console.error("\nNOTHING WAS WRITTEN. Problems:\n" + failures.map((f) => "  - " + f).join("\n"));
  process.exit(1);
}
if (dry) { console.log("\nDry run: all edits match. Nothing written."); process.exit(0); }

writeFileSync(join(root, MAIN), mainPatched);
writeFileSync(join(root, PKG), pkgPatched);
writeFileSync(join(root, VJ), vjPatched);
for (const rel of newFiles) {
  const dest = join(root, rel);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(join(here, "files", rel), dest);
}
console.log("\nDone. Now run: npm install && npm run typecheck && npm run build");
