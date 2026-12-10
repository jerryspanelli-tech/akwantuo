#!/usr/bin/env node
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename } from "node:path";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/audit-master-world.mjs <path-to-glb>");
  process.exit(2);
}

const bytes = await readFile(file);
if (bytes.length < 20 || bytes.toString("ascii", 0, 4) !== "glTF") {
  throw new Error("Input is not a valid binary glTF (GLB) file.");
}

const version = bytes.readUInt32LE(4);
const declaredLength = bytes.readUInt32LE(8);
const jsonLength = bytes.readUInt32LE(12);
const jsonType = bytes.toString("ascii", 16, 20);
if (version !== 2 || declaredLength !== bytes.length || jsonType !== "JSON") {
  throw new Error("GLB header or JSON chunk is invalid (expected glTF 2.0).");
}
if (jsonLength < 2 || 20 + jsonLength > bytes.length) {
  throw new Error("GLB JSON chunk length is outside the file bounds.");
}

const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength).replace(/\0+$/g, "").trim());
const nodes = gltf.nodes ?? [];
const meshes = gltf.meshes ?? [];
const primitives = meshes.flatMap((mesh) => mesh.primitives ?? []);
const vertexCount = primitives.reduce((sum, primitive) => {
  const accessor = gltf.accessors?.[primitive.attributes?.POSITION];
  return sum + (accessor?.count ?? 0);
}, 0);
const indexCount = primitives.reduce((sum, primitive) => {
  const accessor = gltf.accessors?.[primitive.indices];
  return sum + (accessor?.count ?? 0);
}, 0);

const parentByNode = new Map();
let childReferenceCount = 0;
for (let parentIndex = 0; parentIndex < nodes.length; parentIndex++) {
  for (const childIndex of nodes[parentIndex].children ?? []) {
    childReferenceCount++;
    if (parentByNode.has(childIndex)) {
      throw new Error(`Node ${childIndex} has more than one parent; glTF node hierarchy is invalid.`);
    }
    parentByNode.set(childIndex, parentIndex);
  }
}
const rootNodeIndices = nodes.map((_, index) => index).filter((index) => !parentByNode.has(index));
if (nodes.length > 0 && rootNodeIndices.length === 0) {
  throw new Error("No structural root nodes were found; the node hierarchy may contain a cycle.");
}
const depthMemo = new Map();
function depthOf(index, active = new Set()) {
  if (depthMemo.has(index)) return depthMemo.get(index);
  if (active.has(index)) throw new Error(`Cycle detected in glTF node hierarchy at node ${index}.`);
  active.add(index);
  const children = nodes[index].children ?? [];
  const depth = children.length
    ? 1 + Math.max(...children.map((child) => depthOf(child, active)))
    : 0;
  active.delete(index);
  depthMemo.set(index, depth);
  return depth;
}
const maxHierarchyDepth = nodes.length
  ? Math.max(...rootNodeIndices.map((index) => depthOf(index)))
  : 0;

const nodePrefixes = {};
const topLevelPrefixCounts = {};
for (let index = 0; index < nodes.length; index++) {
  const name = nodes[index].name ?? "(unnamed)";
  const prefix = name.includes("_") ? name.split("_")[0] : name;
  nodePrefixes[prefix] = (nodePrefixes[prefix] ?? 0) + 1;
  if (!parentByNode.has(index)) {
    topLevelPrefixCounts[prefix] = (topLevelPrefixCounts[prefix] ?? 0) + 1;
  }
}

const report = {
  file: basename(file),
  bytes: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
  gltfVersion: gltf.asset?.version ?? null,
  generator: gltf.asset?.generator ?? null,
  sceneCount: gltf.scenes?.length ?? 0,
  selectedScene: gltf.scene ?? null,
  sceneRootReferenceCount: gltf.scenes?.[gltf.scene ?? 0]?.nodes?.length ?? 0,
  nodeCount: nodes.length,
  namedNodeCount: nodes.filter((node) => Boolean(node.name)).length,
  structuralRootNodeCount: rootNodeIndices.length,
  structuralRootRatio: nodes.length ? Number((rootNodeIndices.length / nodes.length).toFixed(4)) : 0,
  nodesWithChildren: nodes.filter((node) => (node.children?.length ?? 0) > 0).length,
  childReferenceCount,
  maxHierarchyDepth,
  meshCount: meshes.length,
  primitiveCount: primitives.length,
  materialCount: gltf.materials?.length ?? 0,
  textureCount: gltf.textures?.length ?? 0,
  imageCount: gltf.images?.length ?? 0,
  animationCount: gltf.animations?.length ?? 0,
  animationChannelCount: (gltf.animations ?? []).reduce((sum, animation) => sum + (animation.channels?.length ?? 0), 0),
  skinCount: gltf.skins?.length ?? 0,
  vertexCount,
  indexCount,
  extensionsUsed: gltf.extensionsUsed ?? [],
  extensionsRequired: gltf.extensionsRequired ?? [],
  nodePrefixes: Object.fromEntries(Object.entries(nodePrefixes).sort((a, b) => b[1] - a[1])),
  topLevelPrefixCounts: Object.fromEntries(Object.entries(topLevelPrefixCounts).sort((a, b) => b[1] - a[1]))
};

console.log(JSON.stringify(report, null, 2));

if (report.extensionsRequired.some((extension) => extension !== "KHR_lights_punctual")) {
  console.error("Review required extensions before importing into PlayCanvas.");
  process.exitCode = 1;
}
if (report.primitiveCount > 2500) {
  console.warn("Performance warning: primitive count exceeds the 2,500 draw-call planning budget. Merge static geometry by material and stream district chunks before mobile activation.");
}
if (report.structuralRootRatio > 0.5) {
  console.warn("Hierarchy warning: more than half of scene nodes are top-level. Create authored district/zone groups before relying on parent-level streaming.");
}
if (report.imageCount === 0 && report.textureCount > 0) {
  console.error("Texture references exist without embedded images; inspect external resources.");
  process.exitCode = 1;
}
