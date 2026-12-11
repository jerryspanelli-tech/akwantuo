import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

function makeGlb(document, binary) {
  const json=Buffer.from(JSON.stringify(document));
  const jsonPadded=Buffer.alloc(Math.ceil(json.length/4)*4,0x20);json.copy(jsonPadded);
  const binPadded=Buffer.alloc(Math.ceil(binary.length/4)*4);binary.copy(binPadded);
  const total=12+8+jsonPadded.length+8+binPadded.length;
  const header=Buffer.alloc(12);header.write('glTF',0,'ascii');header.writeUInt32LE(2,4);header.writeUInt32LE(total,8);
  const jsonHeader=Buffer.alloc(8);jsonHeader.writeUInt32LE(jsonPadded.length,0);jsonHeader.writeUInt32LE(0x4e4f534a,4);
  const binHeader=Buffer.alloc(8);binHeader.writeUInt32LE(binPadded.length,0);binHeader.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,jsonHeader,jsonPadded,binHeader,binPadded]);
}
function parseGlb(bytes) {
  let document,binary;
  for(let offset=12;offset+8<=bytes.length;){
    const length=bytes.readUInt32LE(offset),type=bytes.readUInt32LE(offset+4),start=offset+8;
    if(type===0x4e4f534a)document=JSON.parse(bytes.toString('utf8',start,start+length).replace(/\0+$/g,'').trim());
    if(type===0x004e4942)binary=bytes.subarray(start,start+length);
    offset=start+length;
  }
  return {document,binary};
}
function readFloatAccessor(gltf,binary,index) {
  const accessor=gltf.accessors[index],view=gltf.bufferViews[accessor.bufferView];
  const start=(view.byteOffset??0)+(accessor.byteOffset??0);
  const width=accessor.type==='VEC4'?4:accessor.type==='VEC3'?3:accessor.type==='VEC2'?2:1;
  return Array.from({length:accessor.count*width},(_,i)=>binary.readFloatLE(start+i*4));
}

test('static chunk exporter bakes node transforms and keeps material batches separate',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'akwantuo-chunk-export-'));
  try {
    const input=path.join(directory,'source.glb'),manifestPath=path.join(directory,'manifest.json'),outputDir=path.join(directory,'out');
    const binary=Buffer.alloc(84);
    const positions=[0,0,0,1,0,0,0,1,0],normals=[0,0,1,0,0,1,0,0,1],indices=[0,1,2];
    positions.forEach((v,i)=>binary.writeFloatLE(v,i*4));
    normals.forEach((v,i)=>binary.writeFloatLE(v,36+i*4));
    indices.forEach((v,i)=>binary.writeUInt16LE(v,72+i*2));
    const document={
      asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],
      nodes:[{name:'STATIC_A',mesh:0},{name:'STATIC_B',mesh:0,translation:[10,0,0]}],
      meshes:[{primitives:[
        {attributes:{POSITION:0,NORMAL:1},indices:2,material:0},
        {attributes:{POSITION:0,NORMAL:1},indices:2,material:1}
      ]}],
      materials:[{},{}],
      accessors:[
        {bufferView:0,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,0]},
        {bufferView:1,componentType:5126,count:3,type:'VEC3'},
        {bufferView:2,componentType:5123,count:3,type:'SCALAR',min:[0],max:[2]}
      ],
      bufferViews:[
        {buffer:0,byteOffset:0,byteLength:36},
        {buffer:0,byteOffset:36,byteLength:36},
        {buffer:0,byteOffset:72,byteLength:6}
      ],
      buffers:[{byteLength:78}]
    };
    fs.writeFileSync(input,makeGlb(document,binary));
    const manifest={nodes:[{nodeIndex:0,runtimeClass:'static',infrastructureCategory:null},{nodeIndex:1,runtimeClass:'static',infrastructureCategory:null}],staticChunkCandidates:[{
      id:'test-chunk',nodeIndices:[0,1],primitiveCount:4,materialIndices:[0,1],semanticGroup:'test-group',gridX:2,gridZ:-1,chunkSize:150,part:1,parts:1,bounds:{min:[0,0,0],max:[11,1,0]},
      batchGroups:[
        {materialIndex:0,mode:4,nodePrimitiveRefs:[{nodeIndex:0,meshIndex:0,primitiveIndex:0},{nodeIndex:1,meshIndex:0,primitiveIndex:0}]},
        {materialIndex:1,mode:4,nodePrimitiveRefs:[{nodeIndex:0,meshIndex:0,primitiveIndex:1},{nodeIndex:1,meshIndex:0,primitiveIndex:1}]}
      ]
    }]};
    fs.writeFileSync(manifestPath,JSON.stringify(manifest));
    const script=path.resolve('scripts/export-master-world-static-chunks.mjs');
    const run=spawnSync(process.execPath,[script,'--input',input,'--manifest',manifestPath,'--output-dir',outputDir],{encoding:'utf8'});
    assert.equal(run.status,0,run.stderr||run.stdout);
    const exported=parseGlb(fs.readFileSync(path.join(outputDir,'test-chunk.glb')));
    assert.equal(exported.document.meshes[0].primitives.length,2);
    assert.deepEqual(exported.document.meshes[0].primitives.map(p=>p.material),[0,1]);
    const first=exported.document.meshes[0].primitives[0];
    const positionsOut=readFloatAccessor(exported.document,exported.binary,first.attributes.POSITION);
    assert.deepEqual(positionsOut,[0,0,0,1,0,0,0,1,0,10,0,0,11,0,0,10,1,0]);
    const indicesAccessor=exported.document.accessors[first.indices];
    assert.equal(indicesAccessor.count,6);
    const indexView=exported.document.bufferViews[indicesAccessor.bufferView];
    const indexStart=indexView.byteOffset??0;
    assert.deepEqual(Array.from({length:6},(_,i)=>exported.binary.readUInt32LE(indexStart+i*4)),[0,1,2,3,4,5]);
    assert.equal(exported.document.buffers[0].byteLength,exported.binary.length);
    const chunkManifest=JSON.parse(fs.readFileSync(path.join(outputDir,'chunks-manifest.json'),'utf8'));
    assert.equal(chunkManifest.exportedChunks,1);
    assert.equal(chunkManifest.chunks[0].file,'test-chunk.glb');
    assert.equal(chunkManifest.chunks[0].semanticGroup,'test-group');
    // Two material batches each contain both source nodes; totals must include
    // every merged primitive, not only the first POSITION accessor.
    assert.equal(chunkManifest.chunks[0].vertexCount,12);
    assert.equal(chunkManifest.chunks[0].indexCount,12);
    assert.deepEqual(chunkManifest.chunks[0].bounds,{min:[0,0,0],max:[11,1,0]});
    assert.deepEqual(chunkManifest.chunks[0].geometryBounds,{min:[0,0,0],max:[11,1,0]});
    assert.deepEqual(chunkManifest.chunks[0].materialIndices,[0,1]);
    assert.deepEqual(chunkManifest.chunks[0].sourceNodeIndices,[0,1]);
  } finally {
    fs.rmSync(directory,{recursive:true,force:true});
  }
});


test('static chunk exporter transforms normals/tangents correctly and reverses reflected triangle winding',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'akwantuo-transform-export-'));
  try {
    const input=path.join(directory,'source.glb'),manifestPath=path.join(directory,'manifest.json'),outputDir=path.join(directory,'out');
    const binary=Buffer.alloc(128);
    const positions=[0,0,0,1,0,0,0,1,0],normals=[1,1,0,1,1,0,1,1,0];
    const tangents=[1,-1,0,1,1,-1,0,1,1,-1,0,1],indices=[0,1,2];
    positions.forEach((v,i)=>binary.writeFloatLE(v,i*4));
    normals.forEach((v,i)=>binary.writeFloatLE(v,36+i*4));
    tangents.forEach((v,i)=>binary.writeFloatLE(v,72+i*4));
    indices.forEach((v,i)=>binary.writeUInt16LE(v,120+i*2));
    const document={
      asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],
      nodes:[
        {name:'SCALED_STATIC',mesh:0,translation:[10,0,0],scale:[2,1,1]},
        {name:'REFLECTED_STATIC',mesh:0,translation:[-5,0,0],scale:[-1,1,1]}
      ],
      meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TANGENT:2},indices:3,material:0}]}],
      materials:[{}],
      accessors:[
        {bufferView:0,componentType:5126,count:3,type:'VEC3'},
        {bufferView:1,componentType:5126,count:3,type:'VEC3'},
        {bufferView:2,componentType:5126,count:3,type:'VEC4'},
        {bufferView:3,componentType:5123,count:3,type:'SCALAR'}
      ],
      bufferViews:[
        {buffer:0,byteOffset:0,byteLength:36},
        {buffer:0,byteOffset:36,byteLength:36},
        {buffer:0,byteOffset:72,byteLength:48},
        {buffer:0,byteOffset:120,byteLength:6}
      ],
      buffers:[{byteLength:126}]
    };
    fs.writeFileSync(input,makeGlb(document,binary));
    fs.writeFileSync(manifestPath,JSON.stringify({nodes:[{nodeIndex:0,runtimeClass:'static',infrastructureCategory:null},{nodeIndex:1,runtimeClass:'static',infrastructureCategory:null}],staticChunkCandidates:[{
      id:'transform-chunk',nodeIndices:[0,1],
      batchGroups:[{materialIndex:0,mode:4,nodePrimitiveRefs:[
        {nodeIndex:0,meshIndex:0,primitiveIndex:0},{nodeIndex:1,meshIndex:0,primitiveIndex:0}
      ]}]
    }]}));
    const run=spawnSync(process.execPath,[path.resolve('scripts/export-master-world-static-chunks.mjs'),
      '--input',input,'--manifest',manifestPath,'--output-dir',outputDir],{encoding:'utf8'});
    assert.equal(run.status,0,run.stderr||run.stdout);
    const output=parseGlb(fs.readFileSync(path.join(outputDir,'transform-chunk.glb')));
    const primitive=output.document.meshes[0].primitives[0];
    const normal=readFloatAccessor(output.document,output.binary,primitive.attributes.NORMAL);
    assert.ok(Math.abs(normal[0]-1/Math.sqrt(5))<1e-5);
    assert.ok(Math.abs(normal[1]-2/Math.sqrt(5))<1e-5);
    assert.ok(Math.abs(normal[9]+Math.SQRT1_2)<1e-5);
    assert.ok(Math.abs(normal[10]-Math.SQRT1_2)<1e-5);
    const tangent=readFloatAccessor(output.document,output.binary,primitive.attributes.TANGENT);
    assert.ok(Math.abs(tangent[0]-2/Math.sqrt(5))<1e-5);
    assert.ok(Math.abs(tangent[1]+1/Math.sqrt(5))<1e-5);
    assert.equal(tangent[15],-1);
    const indexAccessor=output.document.accessors[primitive.indices];
    const indexView=output.document.bufferViews[indexAccessor.bufferView];
    const indexStart=indexView.byteOffset??0;
    assert.deepEqual(Array.from({length:6},(_,i)=>output.binary.readUInt32LE(indexStart+i*4)),[0,1,2,3,5,4]);
    const position=readFloatAccessor(output.document,output.binary,primitive.attributes.POSITION);
    assert.deepEqual(position,[10,0,0,12,0,0,10,1,0,-5,0,0,-6,0,0,-5,1,0]);
  } finally {
    fs.rmSync(directory,{recursive:true,force:true});
  }
});

test('static chunk exporter refuses triangle strips rather than joining independent strips',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'akwantuo-strip-reject-'));
  try {
    const input=path.join(directory,'source.glb'),manifestPath=path.join(directory,'manifest.json'),outputDir=path.join(directory,'out');
    const binary=Buffer.alloc(36);[0,0,0,1,0,0,0,1,0].forEach((v,i)=>binary.writeFloatLE(v,i*4));
    const document={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],
      meshes:[{primitives:[{attributes:{POSITION:0},mode:5}]}],buffers:[{byteLength:36}],
      bufferViews:[{buffer:0,byteOffset:0,byteLength:36}],
      accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3'}]};
    fs.writeFileSync(input,makeGlb(document,binary));
    fs.writeFileSync(manifestPath,JSON.stringify({nodes:[{nodeIndex:0,runtimeClass:'static',infrastructureCategory:null}],staticChunkCandidates:[{
      id:'strip-chunk',nodeIndices:[0],
      batchGroups:[{materialIndex:-1,mode:5,nodePrimitiveRefs:[{nodeIndex:0,meshIndex:0,primitiveIndex:0}]}]
    }]}));
    const run=spawnSync(process.execPath,[path.resolve('scripts/export-master-world-static-chunks.mjs'),
      '--input',input,'--manifest',manifestPath,'--output-dir',outputDir],{encoding:'utf8'});
    assert.notEqual(run.status,0);
    assert.match(run.stderr,/Only triangle-list primitives/);
  } finally {
    fs.rmSync(directory,{recursive:true,force:true});
  }
});


test('static chunk exporter applies inverse-transpose normals under rotated non-uniform scale',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'akwantuo-normal-matrix-'));
  try {
    const input=path.join(directory,'source.glb'),manifestPath=path.join(directory,'manifest.json'),outputDir=path.join(directory,'out');
    const binary=Buffer.alloc(128);
    const positions=[0,0,0,1,0,0,0,1,0],normals=[1,1,0,1,1,0,1,1,0];
    const tangents=[1,-1,0,1,1,-1,0,1,1,-1,0,1],indices=[0,1,2];
    positions.forEach((v,i)=>binary.writeFloatLE(v,i*4));
    normals.forEach((v,i)=>binary.writeFloatLE(v,36+i*4));
    tangents.forEach((v,i)=>binary.writeFloatLE(v,72+i*4));
    indices.forEach((v,i)=>binary.writeUInt16LE(v,120+i*2));
    const half=Math.SQRT1_2;
    const document={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],
      nodes:[{name:'ROTATED_NON_UNIFORM',mesh:0,translation:[10,0,0],rotation:[0,0,half,half],scale:[2,1,1]}],
      meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TANGENT:2},indices:3}]}],
      accessors:[
        {bufferView:0,componentType:5126,count:3,type:'VEC3'},
        {bufferView:1,componentType:5126,count:3,type:'VEC3'},
        {bufferView:2,componentType:5126,count:3,type:'VEC4'},
        {bufferView:3,componentType:5123,count:3,type:'SCALAR'}
      ],
      bufferViews:[
        {buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:36},
        {buffer:0,byteOffset:72,byteLength:48},{buffer:0,byteOffset:120,byteLength:6}
      ],buffers:[{byteLength:126}]};
    fs.writeFileSync(input,makeGlb(document,binary));
    fs.writeFileSync(manifestPath,JSON.stringify({nodes:[{nodeIndex:0,runtimeClass:'static',infrastructureCategory:null}],
      staticChunkCandidates:[{id:'rotated-chunk',nodeIndices:[0],
        batchGroups:[{materialIndex:-1,mode:4,nodePrimitiveRefs:[{nodeIndex:0,meshIndex:0,primitiveIndex:0}]}]}]}));
    const run=spawnSync(process.execPath,[path.resolve('scripts/export-master-world-static-chunks.mjs'),
      '--input',input,'--manifest',manifestPath,'--output-dir',outputDir],{encoding:'utf8'});
    assert.equal(run.status,0,run.stderr||run.stdout);
    const output=parseGlb(fs.readFileSync(path.join(outputDir,'rotated-chunk.glb')));
    const primitive=output.document.meshes[0].primitives[0];
    const normal=readFloatAccessor(output.document,output.binary,primitive.attributes.NORMAL);
    assert.ok(Math.abs(normal[0]+2/Math.sqrt(5))<1e-5);
    assert.ok(Math.abs(normal[1]-1/Math.sqrt(5))<1e-5);
    const tangent=readFloatAccessor(output.document,output.binary,primitive.attributes.TANGENT);
    assert.ok(Math.abs(tangent[0]-1/Math.sqrt(5))<1e-5);
    assert.ok(Math.abs(tangent[1]-2/Math.sqrt(5))<1e-5);
    const position=readFloatAccessor(output.document,output.binary,primitive.attributes.POSITION);
    assert.ok(Math.abs(position[3]-10)<1e-5&&Math.abs(position[4]-2)<1e-5);
    assert.ok(Math.abs(position[6]-9)<1e-5&&Math.abs(position[7])<1e-5);
  } finally {
    fs.rmSync(directory,{recursive:true,force:true});
  }
});
