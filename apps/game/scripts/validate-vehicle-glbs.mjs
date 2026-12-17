import { readFile } from "node:fs/promises";

const manifestPath = new URL("../src/vehicles/vehicleModelAssets.ts", import.meta.url);
const source = await readFile(manifestPath, "utf8");
const assets = [...source.matchAll(/id:\s*"([^"]+)"[\s\S]*?glbUrl:\s*"([^"]+)"/g)]
  .map((match) => ({ id: match[1], url: match[2] }));

if (assets.length !== 6) {
  throw new Error(`Expected six registered vehicle GLBs, found ${assets.length}.`);
}

function readGlbHeader(bytes, id) {
  if (bytes.byteLength < 20) throw new Error(`${id}: GLB is shorter than its header.`);
  const view = new DataView(bytes);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error(`${id}: invalid GLB magic.`);
  const version = view.getUint32(4, true);
  const declaredLength = view.getUint32(8, true);
  if (version !== 2) throw new Error(`${id}: expected glTF 2.0, got version ${version}.`);
  if (declaredLength !== bytes.byteLength) {
    throw new Error(`${id}: GLB length mismatch (header ${declaredLength}, received ${bytes.byteLength}).`);
  }
  const jsonLength = view.getUint32(12, true);
  const jsonType = view.getUint32(16, true);
  if (jsonType !== 0x4e4f534a || 20 + jsonLength > bytes.byteLength) {
    throw new Error(`${id}: missing or invalid GLB JSON chunk.`);
  }
  const jsonText = new TextDecoder().decode(new Uint8Array(bytes, 20, jsonLength)).replace(/[\u0000\u0020]+$/g, "");
  return JSON.parse(jsonText);
}

async function validate(asset) {
  const response = await fetch(asset.url, {
    signal: AbortSignal.timeout(30000),
    headers: { "user-agent": "AKWANTUO-vehicle-asset-validator/1.0" }
  });
  if (!response.ok) throw new Error(`${asset.id}: CDN returned HTTP ${response.status}.`);
  const contentType = response.headers.get("content-type") ?? "";
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength > 100 * 1024 * 1024) {
    throw new Error(`${asset.id}: GLB exceeds the 100 MB validation limit.`);
  }
  const gltf = readGlbHeader(bytes, asset.id);
  const primitives = (gltf.meshes ?? []).flatMap((mesh) => mesh.primitives ?? []);
  if (primitives.length === 0) throw new Error(`${asset.id}: GLB contains no mesh primitives.`);
  const positionAccessors = primitives
    .map((primitive) => gltf.accessors?.[primitive.attributes?.POSITION])
    .filter(Boolean);
  if (positionAccessors.length === 0) throw new Error(`${asset.id}: no POSITION accessors were found.`);
  const bounds = positionAccessors.reduce((result, accessor) => {
    if (!Array.isArray(accessor.min) || !Array.isArray(accessor.max) ||
        accessor.min.length < 3 || accessor.max.length < 3) return result;
    for (let axis = 0; axis < 3; axis++) {
      result.min[axis] = Math.min(result.min[axis], accessor.min[axis]);
      result.max[axis] = Math.max(result.max[axis], accessor.max[axis]);
    }
    return result;
  }, { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
  const dimensions = bounds.max.map((max, axis) => max - bounds.min[axis]);
  if (!dimensions.every((value) => Number.isFinite(value) && value > 0)) {
    throw new Error(`${asset.id}: missing or degenerate POSITION bounds.`);
  }
  return {
    id: asset.id,
    bytes: bytes.byteLength,
    contentType,
    meshes: (gltf.meshes ?? []).length,
    primitives: primitives.length,
    dimensions: dimensions.map((value) => Number(value.toFixed(3)))
  };
}

const results = await Promise.allSettled(assets.map(validate));
let failed = false;
for (let index = 0; index < results.length; index++) {
  const result = results[index];
  if (result.status === "fulfilled") {
    const item = result.value;
    console.log(`PASS ${item.id}: ${item.bytes} bytes, ${item.meshes} meshes, ${item.primitives} primitives, accessor dimensions ${item.dimensions.join(" × ")}`);
  } else {
    failed = true;
    console.error(`FAIL ${assets[index].id}: ${result.reason?.message ?? result.reason}`);
  }
}
if (failed) process.exitCode = 1;
