#!/usr/bin/env node
/**
 * Export static spatial-manifest candidates as standalone GLB chunks.
 * Geometry is baked into source-world coordinates. Animated/skinned/morph
 * nodes and protected road/access infrastructure never enter this exporter.
 *
 * Supported input: ordinary glTF 2.0 GLB with one embedded BIN buffer,
 * non-sparse accessors, and standard numeric vertex attributes.
 */
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};
const input = flag('--input', 'preview 2.glb');
const manifestPath = flag('--manifest', 'master-world-spatial-manifest.json');
const outputDir = flag('--output-dir', 'master-world-chunks');
const selected = flag('--chunk', '');
const maxBytes = Number(flag('--max-chunk-bytes', String(32 * 1024 * 1024)));
if (!Number.isFinite(maxBytes) || maxBytes < 1024) throw new Error('--max-chunk-bytes must be at least 1024');

const source = fs.readFileSync(input);
if (source.toString('ascii', 0, 4) !== 'glTF' || source.readUInt32LE(4) !== 2 || source.readUInt32LE(8) !== source.length) {
  throw new Error('Input must be a valid GLB 2.0 file.');
}
let gltf;
let sourceBin;
for (let offset = 12; offset + 8 <= source.length;) {
  const length = source.readUInt32LE(offset);
  const type = source.readUInt32LE(offset + 4);
  const start = offset + 8;
  if (start + length > source.length) throw new Error('GLB chunk exceeds file boundary.');
  if (type === 0x4e4f534a) gltf = JSON.parse(source.toString('utf8', start, start + length).replace(/\0+$/g, '').trim());
  if (type === 0x004e4942) sourceBin = source.subarray(start, start + length);
  offset = start + length;
}
if (!gltf || !sourceBin) throw new Error('GLB must contain JSON and embedded BIN chunks.');
if ((gltf.buffers ?? []).length !== 1 || gltf.buffers[0].uri) throw new Error('Only a single embedded GLB buffer is supported.');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const candidates = manifest.staticChunkCandidates ?? [];
if (!candidates.length) throw new Error('Manifest has no static chunk candidates.');

const componentTypes = {
  5120: { size: 1, read: (b,o) => b.readInt8(o) },
  5121: { size: 1, read: (b,o) => b.readUInt8(o) },
  5122: { size: 2, read: (b,o) => b.readInt16LE(o) },
  5123: { size: 2, read: (b,o) => b.readUInt16LE(o) },
  5125: { size: 4, read: (b,o) => b.readUInt32LE(o) },
  5126: { size: 4, read: (b,o) => b.readFloatLE(o) }
};
const dimensions = { SCALAR:1, VEC2:2, VEC3:3, VEC4:4, MAT2:4, MAT3:9, MAT4:16 };
function readAccessor(index) {
  const accessor = gltf.accessors?.[index];
  if (!accessor || accessor.sparse) throw new Error('Missing or sparse accessor ' + index);
  const view = gltf.bufferViews?.[accessor.bufferView];
  const type = componentTypes[accessor.componentType];
  const width = dimensions[accessor.type];
  if (!view || !type || !width) throw new Error('Unsupported accessor layout: ' + index);
  const stride = view.byteStride ?? type.size * width;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const end = start + Math.max(0, accessor.count - 1) * stride + type.size * width;
  if (stride < type.size * width || start < 0 || end > sourceBin.length) throw new Error('Accessor outside source BIN: ' + index);
  const values = new Float64Array(accessor.count * width);
  for (let i=0;i<accessor.count;i++) for (let c=0;c<width;c++) {
    values[i*width+c] = type.read(sourceBin, start + i*stride + c*type.size);
  }
  return { values, count:accessor.count, width, accessor };
}
function multiply(a,b) {
  const out = new Array(16).fill(0);
  for(let c=0;c<4;c++) for(let r=0;r<4;r++) for(let k=0;k<4;k++) out[c*4+r]+=a[k*4+r]*b[c*4+k];
  return out;
}
function localMatrix(node) {
  if(node.matrix) return node.matrix;
  const [x,y,z,w]=node.rotation??[0,0,0,1], [sx,sy,sz]=node.scale??[1,1,1], [tx,ty,tz]=node.translation??[0,0,0];
  const x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
  return [(1-(yy+zz))*sx,(xy+wz)*sx,(xz-wy)*sx,0,(xy-wz)*sy,(1-(xx+zz))*sy,(yz+wx)*sy,0,(xz+wy)*sz,(yz-wx)*sz,(1-(xx+yy))*sz,0,tx,ty,tz,1];
}
const parents = new Array(gltf.nodes.length).fill(-1);
for(let i=0;i<gltf.nodes.length;i++) for(const child of gltf.nodes[i].children??[]) parents[child]=i;
const worldCache = new Array(gltf.nodes.length);
function worldMatrix(index) {
  if(worldCache[index]) return worldCache[index];
  const parent=parents[index];
  return worldCache[index]=parent>=0?multiply(worldMatrix(parent),localMatrix(gltf.nodes[index])):localMatrix(gltf.nodes[index]);
}
function transformPosition(m,p) {
  const [x,y,z]=p;
  return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
}
function normalMatrix(m) {
  const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10];
  const A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,det=a*A+b*B+c*C;
  if(Math.abs(det)<1e-12) throw new Error('Cannot transform normals through a singular node matrix.');
  // inverse-transpose of the upper-left 3x3, column-major.
  return [A/det,(c*h-b*i)/det,(b*f-c*e)/det,B/det,(a*i-c*g)/det,(c*d-a*f)/det,C/det,(b*g-a*h)/det,(a*e-b*d)/det];
}
function transformDirection(nm,v) {
  const x=nm[0]*v[0]+nm[3]*v[1]+nm[6]*v[2],y=nm[1]*v[0]+nm[4]*v[1]+nm[7]*v[2],z=nm[2]*v[0]+nm[5]*v[1]+nm[8]*v[2];
  const length=Math.hypot(x,y,z)||1;
  return [x/length,y/length,z/length];
}
function determinant3(m) {
  return m[0]*(m[5]*m[10]-m[9]*m[6])-m[4]*(m[1]*m[10]-m[9]*m[2])+m[8]*(m[1]*m[6]-m[5]*m[2]);
}
function align4(buffer) { const padding=(4-buffer.length%4)%4; return padding?Buffer.concat([buffer,Buffer.alloc(padding)]):buffer; }

function exportChunk(candidate) {
  const refs=(candidate.batchGroups??[]).flatMap(group=>group.nodePrimitiveRefs.map(ref=>({...ref,materialIndex:group.materialIndex,mode:group.mode})));
  if(!refs.length) throw new Error('Chunk '+candidate.id+' has no compatible primitive references.');
  const attributesByKey=new Map();
  const primitives=[];
  let vertexOffset=0;
  const outputAttributes=new Map();
  const outputIndices=[];
  for(const ref of refs) {
    const node=gltf.nodes[ref.nodeIndex], mesh=gltf.meshes[ref.meshIndex], primitive=mesh?.primitives?.[ref.primitiveIndex];
    if(!node || !primitive || node.skin!==undefined || (primitive.targets??[]).length) throw new Error('Unsafe animated/skinned/morph primitive reference in '+candidate.id);
    const matrix=worldMatrix(ref.nodeIndex), normalTransform=normalMatrix(matrix);
    const decoded={};
    let vertexCount=null;
    for(const [semantic,accessorIndex] of Object.entries(primitive.attributes??{})) {
      const data=readAccessor(accessorIndex);
      if(vertexCount===null) vertexCount=data.count;
      if(data.count!==vertexCount) throw new Error('Attribute vertex counts differ in '+candidate.id);
      decoded[semantic]=data;
    }
    if(!decoded.POSITION || decoded.POSITION.width!==3) throw new Error('Primitive has no VEC3 POSITION.');
    const positionData=decoded.POSITION.values;
    const positions=new Float32Array(vertexCount*3);
    for(let v=0;v<vertexCount;v++) positions.set(transformPosition(matrix,[positionData[v*3],positionData[v*3+1],positionData[v*3+2]]),v*3);
    const keyList=Object.keys(decoded).sort();
    for(const semantic of keyList) {
      const data=decoded[semantic], key=semantic;
      const width=data.width;
      if(!outputAttributes.has(key)) outputAttributes.set(key,[]);
      let values;
      if(semantic==='POSITION') values=positions;
      else if(semantic==='NORMAL' && width===3) {
        values=new Float32Array(vertexCount*3);
        for(let v=0;v<vertexCount;v++) values.set(transformDirection(normalTransform,[data.values[v*3],data.values[v*3+1],data.values[v*3+2]]),v*3);
      } else if(semantic==='TANGENT' && width===4) {
        values=new Float32Array(vertexCount*4);
        for(let v=0;v<vertexCount;v++) {
          const tangent=transformDirection(normalTransform,[data.values[v*4],data.values[v*4+1],data.values[v*4+2]]);
          values.set([...tangent,data.values[v*4+3]*(determinant3(matrix)<0?-1:1)],v*4);
        }
      } else {
        values=Float32Array.from(data.values);
      }
      outputAttributes.get(key).push({values,width,vertexCount});
    }
    let indices;
    if(primitive.indices!==undefined) {
      const data=readAccessor(primitive.indices);
      if(data.width!==1) throw new Error('Index accessor is not SCALAR.');
      indices=Array.from(data.values,Number);
    } else indices=Array.from({length:vertexCount},(_,i)=>i);
    for(const index of indices) {
      if(!Number.isInteger(index)||index<0||index>=vertexCount) throw new Error('Invalid primitive index.');
      outputIndices.push(index+vertexOffset);
    }
    vertexOffset+=vertexCount;
    primitives.push({material:ref.materialIndex>=0?ref.materialIndex:undefined,mode:ref.mode});
  }
  const attributes={};
  const chunks=[];
  let byteOffset=0;
  function appendFloatAccessor(values,count,width,target) {
    const bytes=Buffer.alloc(values.length*4);
    for(let i=0;i<values.length;i++) bytes.writeFloatLE(values[i],i*4);
    const aligned=align4(bytes);
    const viewIndex=chunks.length;
    chunks.push(aligned);
    const view={buffer:0,byteOffset,byteLength:bytes.length};
    if(target) view.target=target;
    byteOffset+=aligned.length;
    const accessor={bufferView:viewIndex,componentType:5126,count,type:width===1?'SCALAR':'VEC'+width};
    if(width===3 && target===34962) {
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<values.length;i+=3) for(let a=0;a<3;a++){min[a]=Math.min(min[a],values[i+a]);max[a]=Math.max(max[a],values[i+a]);}
      accessor.min=min; accessor.max=max;
    }
    return {view,accessor};
  }
  const bufferViews=[],accessors=[];
  for(const [semantic,parts] of outputAttributes) {
    const width=parts[0].width;
    if(parts.some(part=>part.width!==width)) throw new Error('Vertex attribute layout changed inside merged chunk.');
    const values=new Float32Array(vertexOffset*width);
    let offset=0;
    for(const part of parts){values.set(part.values,offset*width);offset+=part.vertexCount;}
    const entry=appendFloatAccessor(values,vertexOffset,width,34962);
    attributes[semantic]=accessors.length;
    bufferViews.push(entry.view);accessors.push(entry.accessor);
  }
  const indexData=Uint32Array.from(outputIndices);
  const indexBytes=Buffer.alloc(indexData.length*4);
  for(let i=0;i<indexData.length;i++) indexBytes.writeUInt32LE(indexData[i],i*4);
  const indexAligned=align4(indexBytes),indexView=bufferViews.length;
  bufferViews.push({buffer:0,byteOffset,byteLength:indexBytes.length,target:34963});
  byteOffset+=indexAligned.length;
  accessors.push({bufferView:indexView,componentType:5125,count:indexData.length,type:'SCALAR',min:[Math.min(...outputIndices)],max:[Math.max(...outputIndices)]});
  chunks.push(indexAligned);
  const mergedPrimitive={attributes,indices:accessors.length-1,mode:primitives[0].mode};
  const materialIndices=new Set(primitives.map(p=>p.material??-1));
  if(materialIndices.size!==1) throw new Error('Batch group crossed material boundaries.');
  if(primitives[0].material!==undefined) mergedPrimitive.material=primitives[0].material;
  const bin=Buffer.concat(chunks);
  const outDoc={
    asset:{version:'2.0',generator:'AKWANTUO static chunk exporter'},
    scene:0,scenes:[{nodes:[0]}],
    nodes:[{name:candidate.id,mesh:0}],
    meshes:[{name:candidate.id,primitives:[mergedPrimitive]}],
    materials:gltf.materials??[],
    accessors,bufferViews,buffers:[{byteLength:bin.length}],
    extensionsUsed:gltf.extensionsUsed??[],
    extensionsRequired:(gltf.extensionsRequired??[]).filter(extension=>extension!=='KHR_lights_punctual'),
  };
  // A static chunk has baked transforms and no node-attached punctual lights.
  for(const extension of outDoc.extensionsRequired) if(!outDoc.extensionsUsed.includes(extension)) throw new Error('Required extension is not declared used: '+extension);
  const json=align4(Buffer.from(JSON.stringify(outDoc)));
  const binary=align4(bin);
  const total=12+8+json.length+8+binary.length;
  const header=Buffer.alloc(12);header.write('glTF',0,'ascii');header.writeUInt32LE(2,4);header.writeUInt32LE(total,8);
  const jsonHeader=Buffer.alloc(8);jsonHeader.writeUInt32LE(json.length,0);jsonHeader.writeUInt32LE(0x4e4f534a,4);
  const binHeader=Buffer.alloc(8);binHeader.writeUInt32LE(binary.length,0);binHeader.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,jsonHeader,json,binHeader,binary]);
}

fs.mkdirSync(outputDir,{recursive:true});
const report=[];
for(const candidate of candidates.filter(item=>!selected||item.id===selected)) {
  const glb=exportChunk(candidate);
  if(glb.length>maxBytes) throw new Error(candidate.id+' exceeds max chunk bytes: '+glb.length+' > '+maxBytes);
  const filename=path.join(outputDir,candidate.id+'.glb');
  fs.writeFileSync(filename,glb);
  report.push({id:candidate.id,file:filename,bytes:glb.length,primitiveCount:1,sourcePrimitiveCount:candidate.primitiveCount,sourceNodeCount:candidate.nodeIndices.length,materialIndices:candidate.materialIndices});
}
if(selected&&!report.length) throw new Error('Requested chunk was not found: '+selected);
const summary={input,manifest:manifestPath,exportedChunks:report.length,totalBytes:report.reduce((sum,item)=>sum+item.bytes,0),chunks:report};
fs.writeFileSync(path.join(outputDir,'chunks-manifest.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify({outputDir,exportedChunks:report.length,totalBytes:summary.totalBytes},null,2));
