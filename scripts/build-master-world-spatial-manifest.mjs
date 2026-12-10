#!/usr/bin/env node
/** Build a world-space spatial manifest from a glTF 2.0 binary (GLB).
 * Uses POSITION accessor bounds and complete node-parent transforms. It does
 * not infer district ownership from branding/name prefixes. */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const value = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const input = value('--input', 'preview 2.glb');
const output = value('--output', 'master-world-spatial-manifest.json');
const cellSize = Number(value('--cell-size', '250'));
const maxCellsPerNode = Number(value('--max-cells-per-node', '256'));
const chunkSize = Number(value('--chunk-size', '150'));
const maxStaticNodesPerChunk = Number(value('--max-static-nodes-per-chunk', '96'));
if (!Number.isFinite(cellSize) || cellSize <= 0) throw new Error('--cell-size must be > 0');
if (!Number.isFinite(chunkSize) || chunkSize <= 0) throw new Error('--chunk-size must be > 0');
if (!Number.isInteger(maxStaticNodesPerChunk) || maxStaticNodesPerChunk < 1) throw new Error('--max-static-nodes-per-chunk must be a positive integer');

const bytes = fs.readFileSync(input);
if (bytes.length < 20 || bytes.toString('utf8', 0, 4) !== 'glTF') throw new Error('Input is not a GLB file');
if (bytes.readUInt32LE(4) !== 2) throw new Error('Only glTF 2.0 GLB is supported');
if (bytes.readUInt32LE(8) !== bytes.length) throw new Error('GLB header length does not match file size');
let cursor = 12;
let document;
let binary;
while (cursor + 8 <= bytes.length) {
  const length = bytes.readUInt32LE(cursor);
  const type = bytes.readUInt32LE(cursor + 4);
  const start = cursor + 8;
  const end = start + length;
  if (end > bytes.length) throw new Error('GLB chunk exceeds file boundary');
  if (type === 0x4e4f534a) document = JSON.parse(bytes.toString('utf8', start, end).replace(/\0+$/g, '').trim());
  if (type === 0x004e4942) binary = bytes.subarray(start, end);
  cursor = end;
}
if (!document || document.asset?.version !== '2.0') throw new Error('Missing glTF 2.0 JSON chunk');
if (!Array.isArray(document.nodes) || !Array.isArray(document.meshes)) throw new Error('Missing nodes or meshes');

function multiply(a, b) {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
    for (let k = 0; k < 4; k++) out[c*4+r] += a[k*4+r] * b[c*4+k];
  return out;
}
function nodeMatrix(node) {
  if (node.matrix) return node.matrix;
  const [x,y,z,w] = node.rotation ?? [0,0,0,1];
  const [sx,sy,sz] = node.scale ?? [1,1,1];
  const [tx,ty,tz] = node.translation ?? [0,0,0];
  const x2=x+x, y2=y+y, z2=z+z;
  const xx=x*x2, xy=x*y2, xz=x*z2, yy=y*y2, yz=y*z2, zz=z*z2;
  const wx=w*x2, wy=w*y2, wz=w*z2;
  return [
    (1-(yy+zz))*sx, (xy+wz)*sx, (xz-wy)*sx, 0,
    (xy-wz)*sy, (1-(xx+zz))*sy, (yz+wx)*sy, 0,
    (xz+wy)*sz, (yz-wx)*sz, (1-(xx+yy))*sz, 0,
    tx,ty,tz,1
  ];
}
function transformPoint(m, p) {
  const [x,y,z] = p;
  const w = m[3]*x + m[7]*y + m[11]*z + m[15];
  const d = w && w !== 1 ? w : 1;
  return [(m[0]*x+m[4]*y+m[8]*z+m[12])/d,
          (m[1]*x+m[5]*y+m[9]*z+m[13])/d,
          (m[2]*x+m[6]*y+m[10]*z+m[14])/d];
}
const parents = new Array(document.nodes.length).fill(-1);
for (let i=0;i<document.nodes.length;i++) for (const child of document.nodes[i].children ?? []) {
  if (!Number.isInteger(child) || child < 0 || child >= parents.length) throw new Error(`Invalid child index under node ${i}`);
  if (parents[child] !== -1) throw new Error(`Node ${child} has multiple parents`);
  parents[child] = i;
}
const worldMatrices = new Array(document.nodes.length);
const visiting = new Uint8Array(document.nodes.length);
function worldMatrix(index) {
  if (worldMatrices[index]) return worldMatrices[index];
  if (visiting[index]) throw new Error(`Cycle detected at node ${index}`);
  visiting[index] = 1;
  const local = nodeMatrix(document.nodes[index]);
  const parent = parents[index];
  const world = parent >= 0 ? multiply(worldMatrix(parent), local) : local;
  visiting[index] = 0;
  worldMatrices[index] = world;
  return world;
}
function accessorBounds(accessorIndex) {
  const accessor = document.accessors?.[accessorIndex];
  if (!accessor) return null;
  if (accessor.min?.length >= 3 && accessor.max?.length >= 3)
    return { min: accessor.min.slice(0,3), max: accessor.max.slice(0,3) };
  // Fallback for ordinary tightly packed FLOAT VEC3 accessors. Sparse or
  // quantized accessors need a full glTF decoder and are reported as skipped.
  const view = document.bufferViews?.[accessor.bufferView];
  if (!binary || !view || accessor.componentType !== 5126 || accessor.type !== 'VEC3' || accessor.sparse) return null;
  const stride = view.byteStride ?? 12;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const lastByte = start + Math.max(0, accessor.count - 1) * stride + 12;
  if (start < 0 || lastByte > binary.length || stride < 12) return null;
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  for (let i=0;i<accessor.count;i++) for (let axis=0;axis<3;axis++) {
    const v = binary.readFloatLE(start + i*stride + axis*4);
    if (!Number.isFinite(v)) continue;
    min[axis]=Math.min(min[axis],v); max[axis]=Math.max(max[axis],v);
  }
  if (!Number.isFinite(min[0])) return null;
  return {min,max};
}
const meshBounds = document.meshes.map((mesh) => {
  const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity];
  let primitiveCount=0, missingBounds=0;
  const materialIndices = new Set();
  for (const primitive of mesh.primitives ?? []) {
    primitiveCount++;
    materialIndices.add(Number.isInteger(primitive.material) ? primitive.material : -1);
    const positionIndex=primitive.attributes?.POSITION;
    if (positionIndex === undefined) { missingBounds++; continue; }
    const bounds=accessorBounds(positionIndex);
    if (!bounds) { missingBounds++; continue; }
    for(let a=0;a<3;a++){ min[a]=Math.min(min[a],bounds.min[a]); max[a]=Math.max(max[a],bounds.max[a]); }
  }
  return Number.isFinite(min[0]) ? {min,max,primitiveCount,missingBounds,materialIndices:[...materialIndices].sort((a,b)=>a-b)} : null;
});

const prefixCounts = new Map();
const animationTargets = new Set((document.animations ?? []).flatMap((animation) =>
  (animation.channels ?? []).map((channel) => channel.target?.node).filter((nodeIndex) => Number.isInteger(nodeIndex))
));
const skinReferencedNodeCount = document.nodes.filter((node) => Number.isInteger(node.skin)).length;
const referencedSkinIndices = new Set(document.nodes.map((node) => node.skin).filter((skinIndex) => Number.isInteger(skinIndex)));
const unreferencedSkinDefinitionCount = (document.skins ?? []).filter((_, index) => !referencedSkinIndices.has(index)).length;
const skinJointNodeIndices = new Set((document.skins ?? []).flatMap((skin) => skin.joints ?? []));
const rigRootMeshNodeCounts = {};
let meshNodesParentedToJointNodes = 0;
for (let index = 0; index < document.nodes.length; index++) {
  if (document.nodes[index].mesh === undefined) continue;
  let parent = parents[index];
  let hasJointAncestor = false;
  let rigRootName = null;
  while (parent >= 0) {
    if (skinJointNodeIndices.has(parent)) hasJointAncestor = true;
    const parentName = document.nodes[parent].name ?? '';
    if (!rigRootName && parentName.startsWith('RIG_')) rigRootName = parentName;
    parent = parents[parent];
  }
  if (hasJointAncestor) meshNodesParentedToJointNodes++;
  if (rigRootName) rigRootMeshNodeCounts[rigRootName] = (rigRootMeshNodeCounts[rigRootName] ?? 0) + 1;
}
const runtimeClassCounts = { static: 0, animated: 0, skinned: 0, morph: 0 };
function hasAnimatedAncestor(index) {
  let parent = parents[index];
  while (parent >= 0) {
    if (animationTargets.has(parent)) return true;
    parent = parents[parent];
  }
  return false;
}
const nodes=[];
const cells=new Map();
const staticChunkGroups = new Map();
const animatedInstances = [];
const infrastructureInstances = [];
const oversized=[];
const skipped=[];
const globalMin=[Infinity,Infinity,Infinity], globalMax=[-Infinity,-Infinity,-Infinity];
const semanticLabels = {
  UG:'university-of-ghana-campus',
  ACCRA_AIRPORT:'airport-campus',
  ACC_STADIUM:'stadium-complex',
  MAKOLA:'makola-market-complex',
  RESIDENTIAL_GARDENS:'residential-gardens-precinct',
  AUTOMOTIVE_MILE:'automotive-mile-precinct',
  HOSPITALITY_AND_NIGHTLIFE:'hospitality-and-nightlife-precinct',
  ISLAND:'island-resort-zone',
  BEACH:'beach-facilities',
  MARINA:'marina-facilities',
  JETSKI:'jet-ski-facilities',
  FORT_MUSEUM:'heritage-fort-museum',
  MALL:'shopping-mall-complex',
  RESORT:'resort-complex',
  MOTORA:'motora-dealership',
  NIGHTLIFE_CLUB:'nightlife-club'
};
function infrastructureCategory(name){
  const upper=name.toUpperCase();
  if(upper.startsWith('ROAD_SURFACE_')) return 'road-surface';
  if(upper.startsWith('ROAD_MARKINGS_')||upper.startsWith('ROAD_MARKING_')||upper.startsWith('MARKINGS_')) return 'road-markings';
  if(upper.startsWith('CURB_')||upper.startsWith('CURBS_')) return 'curbs';
  if(upper.startsWith('BATCH_ROAD_')) return 'roadside-detail';
  if(upper.includes('STREETLIGHT')) return 'streetlights';
  if(upper.startsWith('ROAD_')) return 'road-network-feature';
  if(['_ROAD','_DRIVEWAY','_DROP_OFF_LANE','_LOCAL_STREET','_AVENUE','_STREET'].some((token)=>upper.includes(token))) return 'access-road-feature';
  return null;
}
for(let i=0;i<document.nodes.length;i++) {
  const node=document.nodes[i];
  if(node.mesh === undefined) continue;
  const local=meshBounds[node.mesh];
  if(!local){ skipped.push({nodeIndex:i,name:node.name ?? `node_${i}`,reason:'mesh has no decodable POSITION bounds'}); continue; }
  const matrix=worldMatrix(i);
  const corners=[];
  for(const x of [local.min[0],local.max[0]]) for(const y of [local.min[1],local.max[1]]) for(const z of [local.min[2],local.max[2]])
    corners.push(transformPoint(matrix,[x,y,z]));
  const min=[0,1,2].map(a=>Math.min(...corners.map(p=>p[a])));
  const max=[0,1,2].map(a=>Math.max(...corners.map(p=>p[a])));
  for(let a=0;a<3;a++){globalMin[a]=Math.min(globalMin[a],min[a]);globalMax[a]=Math.max(globalMax[a],max[a]);}
  const name=node.name ?? `node_${i}`;
  const prefix=name.split(/[_\s-]/)[0].toUpperCase();
  prefixCounts.set(prefix,(prefixCounts.get(prefix)??0)+1);
  const semanticKey=Object.keys(semanticLabels).sort((a,b)=>b.length-a.length).find((key)=>name.toUpperCase().startsWith(`${key}_`));
  const roadCategory=infrastructureCategory(name);
  const center=min.map((v,a)=>(v+max[a])/2);
  const hasSkin=node.skin!==undefined;
  const hasMorphTargets=(document.meshes[node.mesh]?.primitives??[]).some(p=>(p.targets??[]).length>0);
  const hasAnimationChannel=animationTargets.has(i);
  const animatedAncestor=hasAnimatedAncestor(i);
  const runtimeClass=hasSkin?'skinned':hasMorphTargets?'morph':(hasAnimationChannel||animatedAncestor)?'animated':'static';
  let rigRootName=null;
  let ancestor=parents[i];
  while(ancestor>=0){
    const ancestorName=document.nodes[ancestor].name??'';
    if(!rigRootName && ancestorName.startsWith('RIG_')) rigRootName=ancestorName;
    ancestor=parents[ancestor];
  }
  runtimeClassCounts[runtimeClass]++;
  const record={nodeIndex:i,name,meshIndex:node.mesh,primitiveCount:local.primitiveCount,
    materialIndices:local.materialIndices,bounds:{min,max},center,semanticGroup:semanticKey ? semanticLabels[semanticKey] : null,
    hasSkin,hasMorphTargets,hasAnimationChannel,hasAnimatedAncestor:animatedAncestor,rigRootName,infrastructureCategory:roadCategory,runtimeClass};
  nodes.push(record);
  if(runtimeClass==='animated'||runtimeClass==='skinned'||runtimeClass==='morph'){
    animatedInstances.push({nodeIndex:i,name,meshIndex:node.mesh,primitiveCount:local.primitiveCount,
      materialIndices:local.materialIndices,rigRootName,semanticGroup:record.semanticGroup,infrastructureCategory:roadCategory,bounds:record.bounds,runtimeClass});
  }else if(roadCategory){
    infrastructureInstances.push({nodeIndex:i,name,meshIndex:node.mesh,primitiveCount:local.primitiveCount,materialIndices:local.materialIndices,
      infrastructureCategory:roadCategory,semanticGroup:record.semanticGroup,bounds:record.bounds});
  }else{
    const chunkX=Math.floor(center[0]/chunkSize);
    const chunkZ=Math.floor(center[2]/chunkSize);
    const semanticGroup=record.semanticGroup??'general-static';
    const groupKey=`${chunkX}:${chunkZ}|${semanticGroup}`;
    if(!staticChunkGroups.has(groupKey)) staticChunkGroups.set(groupKey,{gridX:chunkX,gridZ:chunkZ,semanticGroup,nodeIndices:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],materialIndices:new Set(),meshIndices:new Set(),primitiveCount:0});
    const group=staticChunkGroups.get(groupKey);
    group.nodeIndices.push(i);
    group.meshIndices.add(node.mesh);
    group.primitiveCount+=local.primitiveCount;
    for(const material of local.materialIndices) group.materialIndices.add(material);
    for(let axis=0;axis<3;axis++){group.min[axis]=Math.min(group.min[axis],min[axis]);group.max[axis]=Math.max(group.max[axis],max[axis]);}
  }
  const x0=Math.floor(min[0]/cellSize),x1=Math.floor(max[0]/cellSize);
  const z0=Math.floor(min[2]/cellSize),z1=Math.floor(max[2]/cellSize);
  const count=(x1-x0+1)*(z1-z0+1);
  if(count>maxCellsPerNode){oversized.push({nodeIndex:i,name,cellCoverage:count,centerCell:`${Math.floor(center[0]/cellSize)}:${Math.floor(center[2]/cellSize)}`});continue;}
  for(let x=x0;x<=x1;x++) for(let z=z0;z<=z1;z++) {
    const key=`${x}:${z}`;
    if(!cells.has(key)) cells.set(key,{id:key,gridX:x,gridZ:z,nodeIndices:[]});
    cells.get(key).nodeIndices.push(i);
  }
}
const orderedCells=[...cells.values()].sort((a,b)=>a.gridX-b.gridX||a.gridZ-b.gridZ);
const nodeByIndex=new Map(nodes.map((entry)=>[entry.nodeIndex,entry]));
const staticChunkCandidates=[];
for(const group of [...staticChunkGroups.values()].sort((a,b)=>a.gridX-b.gridX||a.gridZ-b.gridZ||a.semanticGroup.localeCompare(b.semanticGroup))){
  group.nodeIndices.sort((a,b)=>a-b);
  const totalParts=Math.ceil(group.nodeIndices.length/maxStaticNodesPerChunk);
  for(let part=0;part<totalParts;part++){
    const nodeIndices=group.nodeIndices.slice(part*maxStaticNodesPerChunk,(part+1)*maxStaticNodesPerChunk);
    const chunkNodes=nodeIndices.map((nodeIndex)=>nodeByIndex.get(nodeIndex)).filter(Boolean);
    const chunkMin=[0,1,2].map((axis)=>Math.min(...chunkNodes.map((entry)=>entry.bounds.min[axis])));
    const chunkMax=[0,1,2].map((axis)=>Math.max(...chunkNodes.map((entry)=>entry.bounds.max[axis])));
    const chunkMaterials=new Set(chunkNodes.flatMap((entry)=>entry.materialIndices));
    // A safe future merge must keep material, topology and vertex layout
    // compatible. Record these groups without rewriting source geometry.
    const compatibleBatches=new Map();
    for(const entry of chunkNodes){
      const mesh=document.meshes[entry.meshIndex];
      for(let primitiveIndex=0;primitiveIndex<(mesh.primitives??[]).length;primitiveIndex++){
        const primitive=mesh.primitives[primitiveIndex];
        const attributes=Object.entries(primitive.attributes??{}).sort(([a],[b])=>a.localeCompare(b)).map(([semantic,accessorIndex])=>{
          const accessor=document.accessors?.[accessorIndex];
          return {semantic,componentType:accessor?.componentType??null,type:accessor?.type??null,normalized:!!accessor?.normalized};
        });
        const signature=JSON.stringify({material:Number.isInteger(primitive.material)?primitive.material:-1,mode:primitive.mode??4,attributes});
        if(!compatibleBatches.has(signature)) compatibleBatches.set(signature,{
          materialIndex:Number.isInteger(primitive.material)?primitive.material:-1,
          mode:primitive.mode??4,attributes,nodePrimitiveRefs:[]
        });
        compatibleBatches.get(signature).nodePrimitiveRefs.push({nodeIndex:entry.nodeIndex,meshIndex:entry.meshIndex,primitiveIndex});
      }
    }
    const batchGroups=[...compatibleBatches.values()].sort((a,b)=>a.materialIndex-b.materialIndex||a.mode-b.mode||JSON.stringify(a.attributes).localeCompare(JSON.stringify(b.attributes)));
    staticChunkCandidates.push({
      id:`static-${group.gridX}-${group.gridZ}-${group.semanticGroup}-${part+1}`,
      gridX:group.gridX,gridZ:group.gridZ,chunkSize,semanticGroup:group.semanticGroup,part:part+1,parts:totalParts,
      nodeIndices,meshCount:new Set(chunkNodes.map((entry)=>entry.meshIndex)).size,
      primitiveCount:chunkNodes.reduce((sum,entry)=>sum+entry.primitiveCount,0),
      materialIndices:[...chunkMaterials].sort((a,b)=>a-b),batchGroups,
      bounds:{min:chunkMin,max:chunkMax}
    });
  }
}
animatedInstances.sort((a,b)=>a.nodeIndex-b.nodeIndex);
infrastructureInstances.sort((a,b)=>a.nodeIndex-b.nodeIndex);

const result={schemaVersion:1,generatedAt:new Date().toISOString(),source:{file:path.basename(input),bytes:bytes.length,assetVersion:document.asset.version},
  coordinateSystem:{unit:'source GLB units (assumed metres; verify in scene)',axes:{up:'+Y',horizontal:'X/Z',geographicOrientation:'unverified against named landmarks and coast/water geometry'},cellSize,cellOrigin:[0,0],chunkSize,chunkOrigin:[0,0]},
  summary:{nodeCount:document.nodes.length,meshNodeCount:nodes.length,meshCount:document.meshes.length,cellCount:orderedCells.length,
    oversizedNodeCount:oversized.length,skippedMeshNodeCount:skipped.length,staticChunkCandidateCount:staticChunkCandidates.length,animatedInstanceCount:animatedInstances.length,protectedInfrastructureCount:infrastructureInstances.length,maxStaticNodesPerChunk,animationTargetCount:animationTargets.size,animationChannelCount:(document.animations??[]).reduce((sum,a)=>sum+(a.channels?.length??0),0),runtimeClassCounts,skinDefinitionCount:(document.skins??[]).length,skinReferencedNodeCount,unreferencedSkinDefinitionCount,totalSkinJointCount:(document.skins??[]).reduce((sum,skin)=>sum+(skin.joints?.length??0),0),skinJointNodeCount:skinJointNodeIndices.size,meshNodesParentedToJointNodes,rigRootCount:Object.keys(rigRootMeshNodeCounts).length,rigRootMeshNodeCounts,globalBounds:Number.isFinite(globalMin[0])?{min:globalMin,max:globalMax}:null,
    prefixCounts:Object.fromEntries([...prefixCounts.entries()].sort((a,b)=>b[1]-a[1]))},
  policy:{spatialCells:'A mesh node is assigned to every X/Z grid cell touched by its transformed world-space AABB; oversized nodes are listed separately.',
    semanticGroups:'Only explicitly mapped landmark prefixes receive semanticGroup labels. Other prefixes are identifiers, not inferred districts.',
    chunkCandidates:'Static candidates are grouped by centroid X/Z cell and semantic group, then split at maxStaticNodesPerChunk. Material IDs are retained as submesh guidance; no geometry is merged by this script.',
    animated:'Animated, skinned and morph-target nodes are excluded from static chunk candidates and listed separately. This is a classification aid, not proof that rig animation is visually correct.',
    infrastructure:'Road surfaces, named routes, curbs, road markings, streetlights and named access-road features are excluded from static merging candidates and listed separately for later collision, navigation and traffic integration.',
    runtime:'Manifest is planning data only; it does not activate streaming, culling, collision or gameplay.'},
  nodes,cells:orderedCells,staticChunkCandidates,animatedInstances,infrastructureInstances,oversizedNodes:oversized,skippedNodes:skipped};
fs.writeFileSync(output,JSON.stringify(result));
console.log(JSON.stringify({output,bytes:fs.statSync(output).size,summary:result.summary,topCells:orderedCells.length,oversized:oversized.length,skipped:skipped.length},null,2));
