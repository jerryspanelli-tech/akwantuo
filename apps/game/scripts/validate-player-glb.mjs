import fs from "node:fs";
const file=process.argv[2]??"public/assets/characters/generated/player.glb";
const maxBytes=process.argv[3]?Number(process.argv[3]):10*1024*1024;
if(!fs.existsSync(file))throw new Error(`Character GLB was not generated: ${file}`);
const bytes=fs.readFileSync(file);
if(bytes.length<20||bytes.toString("ascii",0,4)!=="glTF")throw new Error("Character asset is not a valid GLB file.");
if(bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length)throw new Error("Character asset must use a valid GLB 2.0 header and declared file length.");
if(Number.isFinite(maxBytes)&&maxBytes>0&&bytes.length>maxBytes)throw new Error(`Character GLB exceeds its ${(maxBytes/1048576).toFixed(1)} MB budget: ${(bytes.length/1048576).toFixed(2)} MB`);
let offset=12,document=null;
while(offset+8<=bytes.length){const n=bytes.readUInt32LE(offset),type=bytes.readUInt32LE(offset+4),start=offset+8,end=start+n;if(end>bytes.length)throw new Error("Character GLB contains a truncated chunk.");if(type===0x4e4f534a){document=JSON.parse(bytes.subarray(start,end).toString("utf8").trim());break;}offset=end;}
if(!document)throw new Error("Character GLB has no JSON document chunk.");
if(!document.meshes?.length)throw new Error("Character GLB contains no character mesh.");
if(!document.skins?.length)throw new Error("Character GLB is not rigged (no skin/skeleton).");
const joints=Math.max(...document.skins.map(skin=>skin.joints?.length??0));
if(joints<40)throw new Error(`Character GLB humanoid rig is too small (${joints} joints; expected at least 40).`);
if(!document.materials?.length)throw new Error("Character GLB contains no materials.");
const clips=(document.animations??[]).map(a=>a.name??""),missing=["idle","walk","run"].filter(n=>!clips.some(c=>new RegExp(n,"i").test(c)));
if(missing.length)throw new Error(`Character GLB is missing required embedded animation clips: ${missing.join(", ")}. Found: ${clips.join(", ")||"none"}`);
console.log(`Validated ${file}: ${(bytes.length/1048576).toFixed(2)} MB; ${document.meshes.length} mesh(es); ${document.materials.length} material(s); ${document.textures?.length??0} texture(s); ${joints} joints; clips: ${clips.join(", ")}`);
