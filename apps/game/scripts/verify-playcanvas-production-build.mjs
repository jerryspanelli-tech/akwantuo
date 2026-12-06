import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";

const dist = join(process.cwd(), "dist");
const requiredPages = ["index.html", "playcanvas.html"];
const retiredPages = [
  "circle-preview.html",
  "station-preview.html",
  "transport-preview.html",
  "greater-accra-transport-preview.html"
];

for (const page of requiredPages) {
  try {
    await stat(join(dist, page));
  } catch {
    throw new Error("PlayCanvas production build is missing " + page);
  }
}

for (const page of retiredPages) {
  try {
    await stat(join(dist, page));
    throw new Error("Legacy Babylon preview leaked into the production build: " + page);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Legacy Babylon")) throw error;
  }
}

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(path));
    else files.push(path);
  }
  return files;
}

const assets = await collectFiles(join(dist, "assets"));
for (const file of assets.filter(path => path.endsWith(".js"))) {
  const source = await readFile(file, "utf8");
  if (/@babylonjs|BABYLON\.Engine|BABYLON\.Scene/.test(source)) {
    throw new Error("Babylon runtime code leaked into the PlayCanvas production bundle: " + file);
  }
}

const javascriptBundles = assets.filter(path => path.endsWith(".js"));
if (javascriptBundles.length < 3) {
  throw new Error("Expected code-split PlayCanvas entry and world-system chunks; found " + javascriptBundles.length + " JavaScript bundle(s).");
}
const largestBundle = Math.max(...await Promise.all(javascriptBundles.map(async file => (await stat(file)).size)));
if (largestBundle > 1_200_000) {
  throw new Error("PlayCanvas production JavaScript chunk exceeds the 1.2 MB transfer budget: " + largestBundle + " bytes.");
}
console.log("PlayCanvas production build verified: legacy Babylon code excluded; dynamic world-system chunks emitted.");
