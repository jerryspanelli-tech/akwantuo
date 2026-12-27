// Run ONCE by a developer (npm run fetch:vendor), then commit the files it creates.
// It copies the decoders and models the game used to load from other websites into this project,
// so the game no longer depends on those sites being online. The game still falls back to the
// original web addresses if a local file is missing.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ASSETS = [
  ["https://cdn.jsdelivr.net/npm/meshoptimizer@1.0.1/meshopt_decoder.mjs", "public/vendor/meshopt_decoder.mjs"],
  ["https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.js", "public/vendor/basis/basis.wasm.js"],
  ["https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.wasm.wasm", "public/vendor/basis/basis.wasm.wasm"],
  ["https://raw.githubusercontent.com/playcanvas/engine/v2.24.1/examples/assets/wasm/basis/basis.js", "public/vendor/basis/basis.js"],
  ["https://tevy.dev/models/supercar/v2/lod1.glb", "public/assets/vehicles/supercar-lod1.glb"],
  ["https://3dcms.info/assets/92852945-ae62-45b6-82ff-6bcb7ab3ae8b.glb", "public/assets/buildings/east-legon-villa.glb"],
  ["https://3dcms.info/assets/9c220afa-fa70-41fb-8ffa-fc5c9c1c3908.glb", "public/assets/buildings/accra-mixed-use-apartment.glb"]
];

let failed = 0;
for (const [url, file] of ASSETS) {
  try {
    const response = await fetch(url);
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || type.includes("text/html")) throw new Error(`HTTP ${response.status} ${type}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 1000) throw new Error(`file is only ${bytes.length} bytes`);
    mkdirSync(dirname(join(process.cwd(), file)), { recursive: true });
    writeFileSync(join(process.cwd(), file), bytes);
    console.log(`ok   ${file}  (${(bytes.length / 1024).toFixed(0)} KB)`);
  } catch (error) {
    failed++;
    console.error(`FAIL ${file}  <- ${url}\n     ${error.message}`);
  }
}
console.log(failed ? `\n${failed} file(s) failed. Re-run, or download them by hand.` : "\nAll files downloaded.");
console.log("Next: check each licence, add it to public/assets/characters/ASSET-LICENSES.md (or a new licences file), then commit the files.");
process.exit(failed ? 1 : 0);
