import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

function makeGlb(document,binary){
  const json=Buffer.from(JSON.stringify(document)),jsonPad=Buffer.alloc(Math.ceil(json.length/4)*4,0x20);json.copy(jsonPad);
  const binPad=Buffer.alloc(Math.ceil(binary.length/4)*4);binary.copy(binPad);
  const header=Buffer.alloc(12);header.write('glTF',0,'ascii');header.writeUInt32LE(2,4);header.writeUInt32LE(12+8+jsonPad.length+8+binPad.length,8);
  const jh=Buffer.alloc(8);jh.writeUInt32LE(jsonPad.length,0);jh.writeUInt32LE(0x4e4f534a,4);
  const bh=Buffer.alloc(8);bh.writeUInt32LE(binPad.length,0);bh.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,jh,jsonPad,bh,binPad]);
}
function fixture(directory){
  const positions=[0,0,0,2,0,0,0,3,0],binary=Buffer.alloc(42);
  positions.forEach((v,i)=>binary.writeFloatLE(v,i*4));
  [0,1,2].forEach((v,i)=>binary.writeUInt16LE(v,36+i*2));
  const doc={asset:{version:'2.0'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],
    buffers:[{byteLength:42}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:6}],
    accessors:[{bufferView:0,componentType:5126,count:3,type:'VEC3'},{bufferView:1,componentType:5125,count:3,type:'SCALAR'}]};
  // Exporter output indices are uint32; rebuild the compact test binary accordingly.
  const out=Buffer.alloc(48);positions.forEach((v,i)=>out.writeFloatLE(v,i*4));[0,1,2].forEach((v,i)=>out.writeUInt32LE(v,36+i*4));
  doc.buffers[0].byteLength=48;doc.bufferViews[1].byteLength=12;
  fs.writeFileSync(path.join(directory,'chunk.glb'),makeGlb(doc,out));
  fs.writeFileSync(path.join(directory,'chunks-manifest.json'),JSON.stringify({exportedChunks:1,totalBytes:fs.statSync(path.join(directory,'chunk.glb')).size,chunks:[{
    id:'test',file:'chunk.glb',bytes:fs.statSync(path.join(directory,'chunk.glb')).size,vertexCount:3,indexCount:3,mergedPrimitiveCount:1,
    geometryBounds:{min:[0,0,0],max:[2,3,0]}
  }]}));
}
test('static chunk validator accepts a structurally sound exported GLB',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'akwantuo-chunk-validate-'));
  try{
    fixture(directory);
    const run=spawnSync(process.execPath,[path.resolve('scripts/validate-master-world-static-chunks.mjs'),'--input-dir',directory],{encoding:'utf8'});
    assert.equal(run.status,0,run.stderr||run.stdout);
    assert.match(run.stdout,/"validatedChunks": 1/);
  }finally{fs.rmSync(directory,{recursive:true,force:true});}
});
test('static chunk validator rejects manifest geometry-count drift',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'akwantuo-chunk-count-'));
  try{
    fixture(directory);
    const file=path.join(directory,'chunks-manifest.json'),manifest=JSON.parse(fs.readFileSync(file,'utf8'));
    manifest.chunks[0].vertexCount=99;fs.writeFileSync(file,JSON.stringify(manifest));
    const run=spawnSync(process.execPath,[path.resolve('scripts/validate-master-world-static-chunks.mjs'),'--input-dir',directory],{encoding:'utf8'});
    assert.notEqual(run.status,0);
    assert.match(run.stderr,/Manifest geometry count mismatch/);
  }finally{fs.rmSync(directory,{recursive:true,force:true});}
});

test('static chunk validator rejects indices outside the position accessor',()=>{
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'akwantuo-chunk-index-'));
  try{
    fixture(directory);
    const file=path.join(directory,'chunk.glb'),bytes=fs.readFileSync(file);
    let offset=12,binaryStart=-1;
    while(offset+8<=bytes.length){
      const length=bytes.readUInt32LE(offset),type=bytes.readUInt32LE(offset+4);
      if(type===0x004e4942){binaryStart=offset+8;break;}
      offset+=8+length;
    }
    assert.ok(binaryStart>=0);
    bytes.writeUInt32LE(3,binaryStart+36);
    fs.writeFileSync(file,bytes);
    const run=spawnSync(process.execPath,[path.resolve('scripts/validate-master-world-static-chunks.mjs'),'--input-dir',directory],{encoding:'utf8'});
    assert.notEqual(run.status,0);
    assert.match(run.stderr,/Index exceeds vertex count/);
  }finally{fs.rmSync(directory,{recursive:true,force:true});}
});
