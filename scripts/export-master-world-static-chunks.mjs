#!/usr/bin/env node
/**
 * Export static spatial-manifest candidates as standalone GLB chunks.
 * Node transforms are baked into geometry. Animated, skinned, morph-target
 * and protected infrastructure nodes are rejected if they enter a batch.
 */
import fs from 'node:fs';
import path from 'node:path';

const args=process.argv.slice(2);
const flag=(name,fallback)=>{const i=args.indexOf(name);return i>=0&&args[i+1]?args[i+1]:fallback;};
const input=flag('--input','preview 2.glb');
const manifestPath=flag('--manifest','master-world-spatial-manifest.json');
const outputDir=flag('--output-dir','master-world-chunks');
const selected=flag('--chunk','');
const maxBytes=Number(flag('--max-chunk-bytes',String(32*1024*1024)));
if(!Number.isFinite(maxBytes)||maxBytes<1024)throw new Error('--max-chunk-bytes must be at least 1024');

const source=fs.readFileSync(input);
if(source.toString('ascii',0,4)!=='glTF'||source.readUInt32LE(4)!==2||source.readUInt32LE(8)!==source.length)throw new Error('Input must be a valid GLB 2.0 file.');
let gltf,sourceBin;
for(let offset=12;offset+8<=source.length;){
  const length=source.readUInt32LE(offset),type=source.readUInt32LE(offset+4),start=offset+8;
  if(start+length>source.length)throw new Error('GLB chunk exceeds file boundary.');
  if(type===0x4e4f534a)gltf=JSON.parse(source.toString('utf8',start,start+length).replace(/\0+$/g,'').trim());
  if(type===0x004e4942)sourceBin=source.subarray(start,start+length);
  offset=start+length;
}
if(!gltf||!sourceBin)throw new Error('GLB must contain JSON and embedded BIN chunks.');
if((gltf.buffers??[]).length!==1||gltf.buffers[0].uri)throw new Error('Only a single embedded GLB buffer is supported.');
if(!Number.isInteger(gltf.buffers[0].byteLength)||gltf.buffers[0].byteLength>sourceBin.length)throw new Error('GLB BIN chunk is shorter than the declared buffer length.');
if((gltf.images??[]).length||(gltf.textures??[]).length)throw new Error('Texture-bearing GLBs need image/texture remapping; refusing to emit broken materials.');
const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
const candidates=manifest.staticChunkCandidates??[];
if(!candidates.length)throw new Error('Manifest has no static chunk candidates.');
const manifestNodes=new Map((manifest.nodes??[]).map(node=>[node.nodeIndex,node]));
if(!manifestNodes.size)throw new Error('Manifest node classification is required to protect animated and infrastructure nodes.');

const componentTypes={
  5120:{size:1,read:(b,o)=>b.readInt8(o),normalizer:v=>Math.max(v/127,-1)},
  5121:{size:1,read:(b,o)=>b.readUInt8(o),normalizer:v=>v/255},
  5122:{size:2,read:(b,o)=>b.readInt16LE(o),normalizer:v=>Math.max(v/32767,-1)},
  5123:{size:2,read:(b,o)=>b.readUInt16LE(o),normalizer:v=>v/65535},
  5125:{size:4,read:(b,o)=>b.readUInt32LE(o),normalizer:v=>v/4294967295},
  5126:{size:4,read:(b,o)=>b.readFloatLE(o),normalizer:v=>v}
};
const dimensions={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
function readAccessor(index){
  const accessor=gltf.accessors?.[index];
  if(!accessor||accessor.sparse)throw new Error('Missing or sparse accessor '+index);
  const view=gltf.bufferViews?.[accessor.bufferView],type=componentTypes[accessor.componentType],width=dimensions[accessor.type];
  if(!view||!type||!width||!Number.isInteger(view.byteLength)||view.byteLength<0||!Number.isInteger(accessor.count)||accessor.count<1)throw new Error('Unsupported accessor layout: '+index);
  if(accessor.normalized&&![5120,5121,5122,5123].includes(accessor.componentType))throw new Error('Invalid normalized accessor component type: '+index);
  const stride=view.byteStride??type.size*width,start=(view.byteOffset??0)+(accessor.byteOffset??0);
  const end=start+Math.max(0,accessor.count-1)*stride+type.size*width;
  const viewStart=view.byteOffset??0,viewEnd=viewStart+view.byteLength;
  if(stride<type.size*width||start<viewStart+(accessor.byteOffset??0)||end>viewEnd||viewEnd>sourceBin.length)throw new Error('Accessor outside its source buffer view: '+index);
  const values=new Float64Array(accessor.count*width);
  for(let i=0;i<accessor.count;i++)for(let c=0;c<width;c++){
    let value=type.read(sourceBin,start+i*stride+c*type.size);
    if(accessor.normalized)value=type.normalizer(value);
    values[i*width+c]=value;
  }
  return {values,count:accessor.count,width};
}
function multiply(a,b){
  const out=new Array(16).fill(0);
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];
  return out;
}
function localMatrix(node){
  if(node.matrix)return node.matrix;
  const [x,y,z,w]=node.rotation??[0,0,0,1],[sx,sy,sz]=node.scale??[1,1,1],[tx,ty,tz]=node.translation??[0,0,0];
  const x2=x+x,y2=y+y,z2=z+z,xx=x*x2,xy=x*y2,xz=x*z2,yy=y*y2,yz=y*z2,zz=z*z2,wx=w*x2,wy=w*y2,wz=w*z2;
  return [(1-(yy+zz))*sx,(xy+wz)*sx,(xz-wy)*sx,0,(xy-wz)*sy,(1-(xx+zz))*sy,(yz+wx)*sy,0,(xz+wy)*sz,(yz-wx)*sz,(1-(xx+yy))*sz,0,tx,ty,tz,1];
}
const parents=new Array(gltf.nodes.length).fill(-1);
for(let i=0;i<gltf.nodes.length;i++)for(const child of gltf.nodes[i].children??[]){
  if(!Number.isInteger(child)||child<0||child>=parents.length)throw new Error('Invalid node child index.');
  if(parents[child]!==-1)throw new Error('Multiple parents detected.');
  parents[child]=i;
}
const animatedTargets=new Set((gltf.animations??[]).flatMap(animation=>(animation.channels??[]).map(channel=>channel.target?.node).filter(Number.isInteger)));
function isAnimatedOrHasAnimatedAncestor(index){
  let current=index;
  while(current>=0){if(animatedTargets.has(current))return true;current=parents[current];}
  return false;
}
const worldCache=new Array(gltf.nodes.length),worldVisiting=new Uint8Array(gltf.nodes.length);
function worldMatrix(index){
  if(worldCache[index])return worldCache[index];
  if(worldVisiting[index])throw new Error('Node hierarchy cycle detected at '+index);
  worldVisiting[index]=1;
  const parent=parents[index];
  const matrix=parent>=0?multiply(worldMatrix(parent),localMatrix(gltf.nodes[index])):localMatrix(gltf.nodes[index]);
  worldVisiting[index]=0;
  return worldCache[index]=matrix;
}
function transformPosition(m,p){
  const [x,y,z]=p;
  return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
}
function determinant3(m){return m[0]*(m[5]*m[10]-m[9]*m[6])-m[4]*(m[1]*m[10]-m[9]*m[2])+m[8]*(m[1]*m[6]-m[5]*m[2]);}
function normalMatrix(m){
  const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10];
  const A=e*i-f*h,B=f*g-d*i,C=d*h-e*g,det=a*A+b*B+c*C;
  if(Math.abs(det)<1e-12)throw new Error('Cannot transform normals through a singular node matrix.');
  // Return inverse-transpose in column-major layout, matching PlayCanvas/glTF.
  return [A/det,(c*h-b*i)/det,(b*f-c*e)/det,B/det,(a*i-c*g)/det,(c*d-a*f)/det,C/det,(b*g-a*h)/det,(a*e-b*d)/det];
}
function apply3(m,v){
  const x=m[0]*v[0]+m[3]*v[1]+m[6]*v[2],y=m[1]*v[0]+m[4]*v[1]+m[7]*v[2],z=m[2]*v[0]+m[5]*v[1]+m[8]*v[2],length=Math.hypot(x,y,z)||1;
  return [x/length,y/length,z/length];
}
function applyLinear(m,v){
  const x=m[0]*v[0]+m[4]*v[1]+m[8]*v[2],y=m[1]*v[0]+m[5]*v[1]+m[9]*v[2],z=m[2]*v[0]+m[6]*v[1]+m[10]*v[2],length=Math.hypot(x,y,z)||1;
  return [x/length,y/length,z/length];
}
function align4(buffer){const padding=(4-buffer.length%4)%4;return padding?Buffer.concat([buffer,Buffer.alloc(padding)]):buffer;}

function exportChunk(candidate){
  const candidateNodeSet=new Set(candidate.nodeIndices??[]);
  if(!candidateNodeSet.size||candidateNodeSet.size!==(candidate.nodeIndices??[]).length)throw new Error('Candidate node list is empty or contains duplicates: '+candidate.id);
  for(const nodeIndex of candidateNodeSet){
    const record=manifestNodes.get(nodeIndex);
    if(!record||record.runtimeClass!=='static'||record.infrastructureCategory)throw new Error('Candidate includes a non-static or protected node: '+nodeIndex);
  }
  const binaryParts=[],bufferViews=[],accessors=[],mergedPrimitives=[];
  const geometryMin=[Infinity,Infinity,Infinity],geometryMax=[-Infinity,-Infinity,-Infinity];
  let byteOffset=0;
  function appendBytes(bytes,target){
    const aligned=align4(bytes),viewIndex=bufferViews.length;
    bufferViews.push({buffer:0,byteOffset,byteLength:bytes.length,...(target?{target}:{})});
    byteOffset+=aligned.length;binaryParts.push(aligned);return viewIndex;
  }
  function appendFloatAccessor(values,count,width,target){
    const bytes=Buffer.alloc(values.length*4);
    for(let i=0;i<values.length;i++)bytes.writeFloatLE(values[i],i*4);
    const view=appendBytes(bytes,target),accessor={bufferView:view,componentType:5126,count,type:width===1?'SCALAR':'VEC'+width};
    if(width===3&&target===34962){
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<values.length;i+=3)for(let a=0;a<3;a++){min[a]=Math.min(min[a],values[i+a]);max[a]=Math.max(max[a],values[i+a]);}
      accessor.min=min;accessor.max=max;
    }
    const index=accessors.length;accessors.push(accessor);return index;
  }
  const referencedNodes=new Set(),referencedPrimitives=new Set();
  for(const group of candidate.batchGroups??[]){
    const refs=group.nodePrimitiveRefs??[];
    if(!refs.length)continue;
    const attributeParts=new Map(),indices=[],primitiveMode=group.mode??4;
    let vertexOffset=0;
    for(const ref of refs){
      const node=gltf.nodes[ref.nodeIndex],mesh=gltf.meshes[ref.meshIndex],primitive=mesh?.primitives?.[ref.primitiveIndex];
      if(!candidateNodeSet.has(ref.nodeIndex))throw new Error('Batch reference is outside candidate node list: '+candidate.id);
      const refKey=ref.nodeIndex+':'+ref.meshIndex+':'+ref.primitiveIndex;
      if(referencedPrimitives.has(refKey))throw new Error('Duplicate primitive reference in '+candidate.id);
      referencedPrimitives.add(refKey);referencedNodes.add(ref.nodeIndex);
      if(!node||node.mesh!==ref.meshIndex||!primitive||node.skin!==undefined||node.weights||node.extensions&&Object.keys(node.extensions).length||node.camera!==undefined||(primitive.targets??[]).length||(primitive.extensions&&Object.keys(primitive.extensions).length))throw new Error('Unsafe or unsupported node/primitive reference in '+candidate.id);
      if(isAnimatedOrHasAnimatedAncestor(ref.nodeIndex))throw new Error('Animated node/ancestor entered static batch: '+ref.nodeIndex);
      if(primitiveMode!==4)throw new Error('Only triangle-list primitives (mode 4) can be merged safely: '+candidate.id);
      if((primitive.material??-1)!==group.materialIndex)throw new Error('Batch material mismatch in '+candidate.id);
      if((primitive.mode??4)!==primitiveMode)throw new Error('Batch topology mismatch in '+candidate.id);
      const matrix=worldMatrix(ref.nodeIndex),det=determinant3(matrix);
      if(det<0&&primitiveMode!==4)throw new Error('Reflected strip/fan topology is not supported in '+candidate.id);
      const normalTransform=normalMatrix(matrix),decoded={};let vertexCount=null;
      for(const [semantic,accessorIndex] of Object.entries(primitive.attributes??{})){
        if(semantic.startsWith('JOINTS_')||semantic.startsWith('WEIGHTS_'))throw new Error('Unexpected skin vertex attributes in static chunk.');
        const data=readAccessor(accessorIndex);
        if(data.width>4)throw new Error('Matrix vertex attributes are not supported: '+semantic);
        if((semantic==='POSITION'||semantic==='NORMAL')&&data.width!==3)throw new Error(semantic+' must be VEC3.');
        if(semantic==='TANGENT'&&data.width!==4)throw new Error('TANGENT must be VEC4.');
        if(vertexCount===null)vertexCount=data.count;
        if(data.count!==vertexCount)throw new Error('Attribute vertex counts differ in '+candidate.id);
        decoded[semantic]=data;
      }
      if(!decoded.POSITION||decoded.POSITION.width!==3)throw new Error('Primitive has no VEC3 POSITION.');
      const semanticList=Object.keys(decoded).sort();
      const declaredLayout=(group.attributes??[]).map(attribute=>attribute.semantic).sort();
      if(declaredLayout.length&&JSON.stringify(declaredLayout)!==JSON.stringify(semanticList))throw new Error('Manifest attribute layout mismatch in '+candidate.id);
      if((group.attributes??[]).length){
        const actualLayout=semanticList.map(semantic=>{
          const accessor=gltf.accessors[primitive.attributes[semantic]];
          return {semantic,componentType:accessor.componentType,type:accessor.type,normalized:!!accessor.normalized};
        });
        if(JSON.stringify(actualLayout)!==JSON.stringify(group.attributes))throw new Error('Manifest vertex format mismatch in '+candidate.id);
      }
      if(attributeParts.size&&JSON.stringify([...attributeParts.keys()].sort())!==JSON.stringify(semanticList))throw new Error('Attribute layouts differ inside batch group '+candidate.id);
      for(const semantic of semanticList){
        const data=decoded[semantic],width=data.width;
        let values;
        if(semantic==='POSITION'){
          values=new Float32Array(vertexCount*3);
          for(let v=0;v<vertexCount;v++){
            const point=transformPosition(matrix,[data.values[v*3],data.values[v*3+1],data.values[v*3+2]]);
            for(let axis=0;axis<3;axis++){
              if(!Number.isFinite(point[axis]))throw new Error('Non-finite transformed position in '+candidate.id);
              geometryMin[axis]=Math.min(geometryMin[axis],point[axis]);
              geometryMax[axis]=Math.max(geometryMax[axis],point[axis]);
            }
            values.set(point,v*3);
          }
        }else if(semantic==='NORMAL'&&width===3){
          values=new Float32Array(vertexCount*3);
          for(let v=0;v<vertexCount;v++)values.set(apply3(normalTransform,[data.values[v*3],data.values[v*3+1],data.values[v*3+2]]),v*3);
        }else if(semantic==='TANGENT'&&width===4){
          values=new Float32Array(vertexCount*4);
          for(let v=0;v<vertexCount;v++){
            let tangent=applyLinear(matrix,[data.values[v*4],data.values[v*4+1],data.values[v*4+2]]);
            if(decoded.NORMAL?.width===3){
              const normal=apply3(normalTransform,[decoded.NORMAL.values[v*3],decoded.NORMAL.values[v*3+1],decoded.NORMAL.values[v*3+2]]);
              const dot=tangent[0]*normal[0]+tangent[1]*normal[1]+tangent[2]*normal[2];
              tangent=[tangent[0]-dot*normal[0],tangent[1]-dot*normal[1],tangent[2]-dot*normal[2]];
              const length=Math.hypot(...tangent)||1;tangent=tangent.map(value=>value/length);
            }
            values.set([...tangent,data.values[v*4+3]*(det<0?-1:1)],v*4);
          }
        }else values=Float32Array.from(data.values);
        if(!attributeParts.has(semantic))attributeParts.set(semantic,[]);
        attributeParts.get(semantic).push({values,width,count:vertexCount});
      }
      let localIndices;
      if(primitive.indices!==undefined){
        const indexAccessor=gltf.accessors[primitive.indices];
        if(![5121,5123,5125].includes(indexAccessor?.componentType)||indexAccessor.normalized)throw new Error('Indices must use unsigned, non-normalized integer accessors.');
        const decodedIndices=readAccessor(primitive.indices);
        if(decodedIndices.width!==1)throw new Error('Index accessor is not SCALAR.');
        localIndices=Array.from(decodedIndices.values,Number);
      }else localIndices=Array.from({length:vertexCount},(_,i)=>i);
      if(localIndices.length%3!==0)throw new Error('Triangle-list index count must be divisible by three in '+candidate.id);
      for(const index of localIndices){if(!Number.isInteger(index)||index<0||index>=vertexCount)throw new Error('Invalid index in '+candidate.id);indices.push(index+vertexOffset);}
      if(det<0&&primitiveMode===4)for(let i=indices.length-localIndices.length;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
      vertexOffset+=vertexCount;
    }
    const mergedAttributes={};
    for(const [semantic,parts] of attributeParts){
      const width=parts[0].width;
      if(parts.some(part=>part.width!==width))throw new Error('Attribute widths differ in '+candidate.id);
      const values=new Float32Array(vertexOffset*width);let offset=0;
      for(const part of parts){values.set(part.values,offset*width);offset+=part.count;}
      mergedAttributes[semantic]=appendFloatAccessor(values,vertexOffset,width,34962);
    }
    if(!indices.length)throw new Error('Empty index buffer in '+candidate.id);
    const indexBytes=Buffer.alloc(indices.length*4);
    let minIndex=Infinity,maxIndex=-Infinity;
    for(let i=0;i<indices.length;i++){indexBytes.writeUInt32LE(indices[i],i*4);minIndex=Math.min(minIndex,indices[i]);maxIndex=Math.max(maxIndex,indices[i]);}
    const indexView=appendBytes(indexBytes,34963),indexAccessor=accessors.length;
    accessors.push({bufferView:indexView,componentType:5125,count:indices.length,type:'SCALAR',min:[minIndex],max:[maxIndex]});
    const merged={attributes:mergedAttributes,indices:indexAccessor,mode:primitiveMode};
    if(group.materialIndex>=0)merged.material=group.materialIndex;
    mergedPrimitives.push(merged);
  }
  if(referencedNodes.size!==candidateNodeSet.size)throw new Error('One or more candidate nodes have no exported primitive references: '+candidate.id);
  if(!mergedPrimitives.length)throw new Error('Chunk '+candidate.id+' has no exportable batch groups.');
  const bin=Buffer.concat(binaryParts);
  const extensionsUsed=(gltf.extensionsUsed??[]).filter(extension=>extension!=='KHR_lights_punctual');
  const extensionsRequired=(gltf.extensionsRequired??[]).filter(extension=>extension!=='KHR_lights_punctual');
  const outDoc={
    asset:{version:'2.0',generator:'AKWANTUO static chunk exporter'},
    scene:0,scenes:[{nodes:[0]}],nodes:[{name:candidate.id,mesh:0}],meshes:[{name:candidate.id,primitives:mergedPrimitives}],
    materials:gltf.materials??[],accessors,bufferViews,buffers:[{byteLength:bin.length}],
    ...(extensionsUsed.length?{extensionsUsed}:{}),...(extensionsRequired.length?{extensionsRequired}:{})
  };
  for(const extension of extensionsRequired)if(!extensionsUsed.includes(extension))throw new Error('Required extension is not declared used: '+extension);
  const json=align4(Buffer.from(JSON.stringify(outDoc))),binary=align4(bin),total=12+8+json.length+8+binary.length;
  const header=Buffer.alloc(12);header.write('glTF',0,'ascii');header.writeUInt32LE(2,4);header.writeUInt32LE(total,8);
  const jsonHeader=Buffer.alloc(8);jsonHeader.writeUInt32LE(json.length,0);jsonHeader.writeUInt32LE(0x4e4f534a,4);
  const binHeader=Buffer.alloc(8);binHeader.writeUInt32LE(binary.length,0);binHeader.writeUInt32LE(0x004e4942,4);
  // Counts are totals across every material/layout batch in the chunk.
  // Reading only the first POSITION accessor under-reported multi-material chunks.
  const vertexCount=mergedPrimitives.reduce((sum,primitive)=>{
    const positionAccessor=primitive.attributes?.POSITION;
    return sum+(Number.isInteger(positionAccessor)?accessors[positionAccessor].count:0);
  },0);
  const indexCount=mergedPrimitives.reduce((sum,primitive)=>sum+accessors[primitive.indices].count,0);
  const geometryBounds={min:geometryMin,max:geometryMax};
  if(geometryMin.some(value=>!Number.isFinite(value))||geometryMax.some(value=>!Number.isFinite(value)))throw new Error('Chunk has no finite transformed geometry bounds: '+candidate.id);
  return {bytes:Buffer.concat([header,jsonHeader,json,binHeader,binary]),primitiveCount:mergedPrimitives.length,vertexCount,indexCount,geometryBounds};
}
fs.mkdirSync(outputDir,{recursive:true});
const report=[];
for(const candidate of candidates.filter(item=>!selected||item.id===selected)){
  const result=exportChunk(candidate);
  if(result.bytes.length>maxBytes)throw new Error(candidate.id+' exceeds max chunk bytes: '+result.bytes.length+' > '+maxBytes);
  const filename=path.join(outputDir,candidate.id+'.glb');fs.writeFileSync(filename,result.bytes);
  report.push({
    id:candidate.id,file:path.basename(filename),bytes:result.bytes.length,
    mergedPrimitiveCount:result.primitiveCount,vertexCount:result.vertexCount,indexCount:result.indexCount,
    sourcePrimitiveCount:candidate.primitiveCount,sourceNodeCount:candidate.nodeIndices.length,
    semanticGroup:candidate.semanticGroup,gridX:candidate.gridX,gridZ:candidate.gridZ,
    chunkSize:candidate.chunkSize,part:candidate.part,parts:candidate.parts,
    bounds:candidate.bounds,geometryBounds:result.geometryBounds,materialIndices:candidate.materialIndices,
    sourceNodeIndices:candidate.nodeIndices
  });
}
if(selected&&!report.length)throw new Error('Requested chunk was not found: '+selected);
const summary={
  input,manifest:manifestPath,coordinateSystem:manifest.coordinateSystem??null,
  exportedChunks:report.length,totalBytes:report.reduce((sum,item)=>sum+item.bytes,0),chunks:report
};
fs.writeFileSync(path.join(outputDir,'chunks-manifest.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify({outputDir,exportedChunks:report.length,totalBytes:summary.totalBytes},null,2));
