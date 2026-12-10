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
  return Array.from({length:accessor.count*(accessor.type==='VEC3'?3:1)},(_,i)=>binary.readFloatLE(start+i*4));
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
    const manifest={staticChunkCandidates:[{
      id:'test-chunk',nodeIndices:[0,1],primitiveCount:4,materialIndices:[0,1],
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
    assert.equal(JSON.parse(fs.readFileSync(path.join(outputDir,'chunks-manifest.json'),'utf8')).exportedChunks,1);
  } finally {
    fs.rmSync(directory,{recursive:true,force:true});
  }
});
