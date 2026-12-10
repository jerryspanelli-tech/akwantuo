#!/usr/bin/env node
/** Independently validate exported AKWANTUO static GLB chunks against chunks-manifest.json. */
import fs from 'node:fs';
import path from 'node:path';

const args=process.argv.slice(2);
const flag=(name,fallback)=>{const i=args.indexOf(name);return i>=0&&args[i+1]?args[i+1]:fallback;};
const directory=flag('--input-dir','master-world-chunks');
const manifestFile=flag('--manifest',path.join(directory,'chunks-manifest.json'));
const tolerance=Number(flag('--bounds-tolerance','0.0001'));
if(!Number.isFinite(tolerance)||tolerance<0)throw new Error('--bounds-tolerance must be a non-negative number.');
const manifest=JSON.parse(fs.readFileSync(manifestFile,'utf8'));
if(!Array.isArray(manifest.chunks)||manifest.chunks.length===0)throw new Error('Chunk manifest has no chunks.');
const componentBytes={5121:1,5123:2,5125:4,5126:4};
const dimensions={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
function parseGlb(file){
  const bytes=fs.readFileSync(file);
  if(bytes.length<20||bytes.toString('ascii',0,4)!=='glTF'||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw new Error('Invalid GLB 2.0 header: '+file);
  let document,binary,offset=12;
  while(offset+8<=bytes.length){
    const length=bytes.readUInt32LE(offset),type=bytes.readUInt32LE(offset+4),start=offset+8,end=start+length;
    if(end>bytes.length)throw new Error('GLB chunk exceeds file boundary: '+file);
    if(type===0x4e4f534a)document=JSON.parse(bytes.toString('utf8',start,end).replace(/\0+$/g,'').trim());
    if(type===0x004e4942)binary=bytes.subarray(start,end);
    offset=end;
  }
  if(offset!==bytes.length||!document||!binary)throw new Error('GLB must contain complete JSON and BIN chunks: '+file);
  if(document.asset?.version!=='2.0'||(document.buffers??[]).length!==1||document.buffers[0].uri)throw new Error('Chunk must use one embedded glTF 2.0 buffer: '+file);
  if(document.buffers[0].byteLength>binary.length)throw new Error('Declared buffer exceeds BIN chunk: '+file);
  if((document.images??[]).length||(document.textures??[]).length)throw new Error('Unexpected external texture payload in static chunk: '+file);
  return {document,binary};
}
function accessorData(doc,bin,index,expectedType,expectedComponent){
  const a=doc.accessors?.[index],view=doc.bufferViews?.[a?.bufferView];
  if(!a||!view||a.sparse||a.type!==expectedType||a.componentType!==expectedComponent||a.normalized)throw new Error('Unsupported or missing accessor '+index);\n  if(view.buffer!==0||!Number.isInteger(view.byteLength)||view.byteLength<0||!Number.isInteger(view.byteOffset??0)||!Number.isInteger(a.byteOffset??0))throw new Error('Invalid buffer-view range for accessor '+index);
  const bytes=componentBytes[a.componentType],width=dimensions[a.type],stride=view.byteStride??bytes*width;
  const start=(view.byteOffset??0)+(a.byteOffset??0),viewEnd=(view.byteOffset??0)+view.byteLength;
  const end=start+Math.max(0,a.count-1)*stride+bytes*width;
  if(!Number.isInteger(a.count)||a.count<1||!Number.isInteger(stride)||stride<bytes*width||start<view.byteOffset+(a.byteOffset??0)||end>viewEnd||viewEnd>bin.length)throw new Error('Accessor outside buffer view: '+index);
  return {accessor:a,read(i,c=0){
    const at=start+i*stride+c*bytes;
    if(expectedComponent===5126)return bin.readFloatLE(at);
    if(expectedComponent===5125)return bin.readUInt32LE(at);
    if(expectedComponent===5123)return bin.readUInt16LE(at);
    return bin.readUInt8(at);
  }};
}
function close(a,b){return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tolerance;}
const seen=new Set();let totalBytes=0,totalVertices=0,totalIndices=0,totalPrimitives=0;
for(const item of manifest.chunks){
  if(typeof item.file!=='string'||path.basename(item.file)!==item.file||!item.file.endsWith('.glb'))throw new Error('Unsafe chunk filename in manifest.');
  if(seen.has(item.file))throw new Error('Duplicate chunk filename: '+item.file);seen.add(item.file);
  const file=path.join(directory,item.file),{document:doc,binary}=parseGlb(file),stat=fs.statSync(file);
  if(stat.size!==item.bytes)throw new Error('File byte count mismatch: '+item.id);
  if((doc.animations??[]).length||(doc.skins??[]).length||(doc.cameras??[]).length)throw new Error('Static chunk contains animation, skin or camera: '+item.id);
  const primitives=(doc.meshes??[]).flatMap(mesh=>mesh.primitives??[]);
  if(!primitives.length||primitives.some(p=>(p.mode??4)!==4))throw new Error('Chunk has no triangle-list primitives or has unsupported topology: '+item.id);
  let vertices=0,indices=0;const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const primitive of primitives){
    if(primitive.targets?.length||primitive.extensions&&Object.keys(primitive.extensions).length)throw new Error('Unsupported primitive extension or morph target: '+item.id);
    const position=accessorData(doc,binary,primitive.attributes?.POSITION,'VEC3',5126);
    vertices+=position.accessor.count;
    for(let i=0;i<position.accessor.count;i++)for(let axis=0;axis<3;axis++){
      const value=position.read(i,axis);if(!Number.isFinite(value))throw new Error('Non-finite position: '+item.id);
      min[axis]=Math.min(min[axis],value);max[axis]=Math.max(max[axis],value);
    }
    if(primitive.attributes?.NORMAL!==undefined)accessorData(doc,binary,primitive.attributes.NORMAL,'VEC3',5126);
    if(primitive.attributes?.TANGENT!==undefined)accessorData(doc,binary,primitive.attributes.TANGENT,'VEC4',5126);
    for(const [semantic,index] of Object.entries(primitive.attributes??{}))if(!['POSITION','NORMAL','TANGENT','TEXCOORD_0'].includes(semantic))throw new Error('Unexpected vertex semantic '+semantic+' in '+item.id);
    if(primitive.attributes?.TEXCOORD_0!==undefined)accessorData(doc,binary,primitive.attributes.TEXCOORD_0,'VEC2',5126);
    if(primitive.material!==undefined&&(!Number.isInteger(primitive.material)||primitive.material<0||primitive.material>=(doc.materials??[]).length))throw new Error('Invalid material reference: '+item.id);
    const index=accessorData(doc,binary,primitive.indices,'SCALAR',5125);
    indices+=index.accessor.count;
    if(index.accessor.count%3!==0)throw new Error('Triangle index count is not divisible by three: '+item.id);
    for(let i=0;i<index.accessor.count;i++)if(index.read(i)>=position.accessor.count)throw new Error('Index exceeds vertex count: '+item.id);
  }
  if(vertices!==item.vertexCount||indices!==item.indexCount||primitives.length!==item.mergedPrimitiveCount)throw new Error('Manifest geometry count mismatch: '+item.id);
  for(let axis=0;axis<3;axis++)if(!close(min[axis],item.geometryBounds?.min?.[axis])||!close(max[axis],item.geometryBounds?.max?.[axis]))throw new Error('Manifest geometry bounds mismatch: '+item.id);
  totalBytes+=stat.size;totalVertices+=vertices;totalIndices+=indices;totalPrimitives+=primitives.length;
}
if(totalBytes!==manifest.totalBytes||manifest.exportedChunks!==manifest.chunks.length)throw new Error('Top-level chunk manifest totals do not match its entries.');
console.log(JSON.stringify({validatedChunks:manifest.chunks.length,totalBytes,totalVertices,totalIndices,totalPrimitives},null,2));
