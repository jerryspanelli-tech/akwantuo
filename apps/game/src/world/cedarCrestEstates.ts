import { Color3, MeshBuilder, Scene, StandardMaterial } from "@babylonjs/core";
import type { ChunkBounds, ChunkHandle } from "./chunkManager";
import type { ChunkBuildResult, ChunkGenerator } from "./chunkRegistry";

export type CedarCrestHome = Readonly<{ id: string; name: string; style: string; x: number; z: number; floors: 1 | 2 | 3; wall: string; trim: string; priceGhs: number; bedrooms: number; bathrooms: number; hasPool: boolean; hasGarage: true }>;
export const CEDAR_CREST_DISTRICT = { id: "cedar-crest-estates", name: "Cedar Crest Estates", description: "A gated luxury residential enclave in the north-eastern Greater Accra game world.", anchor: { x: 8600, z: 4200 }, roadAccess: ["cedar-crest-connector", "cedar-crest-avenue", "cedar-crest-garden-lane"], populationSimulation: false, ambientVehicles: false } as const;
/** Fictional in-world asking prices in Ghana cedis, not real property valuations. */
export const CEDAR_CREST_HOMES: readonly CedarCrestHome[] = [
{id:"cedar-crest-01",name:"The Azure Residence",style:"glass-villa",x:8000,z:3650,floors:2,wall:"#e8e9e5",trim:"#263d48",priceGhs:7800000,bedrooms:5,bathrooms:6,hasPool:true,hasGarage:true},
{id:"cedar-crest-02",name:"Palmstone House",style:"tropical-modern",x:8500,z:3650,floors:2,wall:"#d8c6a6",trim:"#654d39",priceGhs:6400000,bedrooms:4,bathrooms:5,hasPool:true,hasGarage:true},
{id:"cedar-crest-03",name:"The Ivory Court",style:"courtyard-mansion",x:9000,z:3650,floors:3,wall:"#f0eee7",trim:"#9b7a45",priceGhs:13500000,bedrooms:7,bathrooms:8,hasPool:true,hasGarage:true},
{id:"cedar-crest-04",name:"Sapphire Gardens",style:"glass-villa",x:8000,z:4250,floors:2,wall:"#dce5e8",trim:"#355d70",priceGhs:9200000,bedrooms:6,bathrooms:7,hasPool:true,hasGarage:true},
{id:"cedar-crest-05",name:"Cocoa Grove Villa",style:"tropical-modern",x:8500,z:4250,floors:2,wall:"#cbb79b",trim:"#594632",priceGhs:5800000,bedrooms:4,bathrooms:5,hasPool:false,hasGarage:true},
{id:"cedar-crest-06",name:"The Grand Cedar",style:"courtyard-mansion",x:9000,z:4250,floors:3,wall:"#eee9dc",trim:"#8c6b37",priceGhs:11800000,bedrooms:6,bathrooms:8,hasPool:true,hasGarage:true},
{id:"cedar-crest-07",name:"Marble Bay House",style:"minimalist",x:8000,z:4850,floors:1,wall:"#e6e8e7",trim:"#48545a",priceGhs:4900000,bedrooms:4,bathrooms:4,hasPool:false,hasGarage:true},
{id:"cedar-crest-08",name:"Emerald Canopy Villa",style:"tropical-modern",x:8500,z:4850,floors:2,wall:"#d6dfd0",trim:"#35533f",priceGhs:7200000,bedrooms:5,bathrooms:6,hasPool:true,hasGarage:true},
{id:"cedar-crest-09",name:"The Glass Pavilion",style:"glass-villa",x:9000,z:4850,floors:2,wall:"#e4e9e9",trim:"#405b63",priceGhs:10500000,bedrooms:6,bathrooms:7,hasPool:true,hasGarage:true},
{id:"cedar-crest-10",name:"Lakeside Minimal",style:"minimalist",x:8000,z:5450,floors:1,wall:"#e9e7df",trim:"#5b625f",priceGhs:5300000,bedrooms:4,bathrooms:4,hasPool:false,hasGarage:true},
{id:"cedar-crest-11",name:"Golden Palm Manor",style:"courtyard-mansion",x:8500,z:5450,floors:3,wall:"#e9dfc9",trim:"#a17c3e",priceGhs:12800000,bedrooms:7,bathrooms:8,hasPool:true,hasGarage:true},
{id:"cedar-crest-12",name:"Breeze Point Residence",style:"tropical-modern",x:9000,z:5450,floors:2,wall:"#dce5dc",trim:"#49634d",priceGhs:6800000,bedrooms:5,bathrooms:5,hasPool:true,hasGarage:true}
] as const;

function createMaterial(scene: Scene, cache: Map<string, StandardMaterial>, hex: string): StandardMaterial {
 const old=cache.get(hex); if(old) return old;
 const mat=new StandardMaterial("cedar-crest-"+hex.slice(1),scene); mat.diffuseColor=Color3.FromHexString(hex); mat.specularColor=new Color3(.18,.18,.18); cache.set(hex,mat); return mat;
}
function box(scene:Scene,name:string,x:number,y:number,z:number,w:number,h:number,d:number,mat:StandardMaterial):void {
 const m=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene); m.position.set(x,y,z); m.material=mat; m.isPickable=false; m.checkCollisions=false;
}
function buildHome(scene:Scene,h:CedarCrestHome,c:Map<string,StandardMaterial>):void {
 const wall=createMaterial(scene,c,h.wall),trim=createMaterial(scene,c,h.trim),roof=createMaterial(scene,c,"#303a3d"),glass=createMaterial(scene,c,"#5c8995"),pave=createMaterial(scene,c,"#aaa99f"),lawn=createMaterial(scene,c,"#718b59"),green=createMaterial(scene,c,"#315d3d"),leaf=createMaterial(scene,c,"#477d4b"),soil=createMaterial(scene,c,"#80674b");
 const ht=h.floors*4.1;
 box(scene,h.id+"-villa",h.x,ht/2,h.z,31,ht,27,wall); box(scene,h.id+"-roof",h.x,ht+.35,h.z,33,.7,29,roof);
 box(scene,h.id+"-glass-front",h.x,2.2,h.z-13.65,18,3.6,.18,glass); box(scene,h.id+"-upper-glass",h.x,6.3,h.z-13.65,15,2.4,.18,glass);
 box(scene,h.id+"-balcony",h.x,4.25,h.z-17,20,.35,5.5,trim); box(scene,h.id+"-balcony-rail",h.x,4.9,h.z-19.4,20,1.1,.12,glass);
 box(scene,h.id+"-garage",h.x+22,2.1,h.z+2,12,4.2,12,wall); box(scene,h.id+"-garage-door",h.x+22,1.5,h.z-4.1,10.5,2.8,.18,trim);
 box(scene,h.id+"-driveway",h.x+17,.08,h.z+13,22,.16,15,pave); box(scene,h.id+"-lawn",h.x-20,.04,h.z+4,14,.08,34,lawn);
 box(scene,h.id+"-gate-left",h.x-25,1.1,h.z+15,1.1,2.2,1.1,trim); box(scene,h.id+"-gate-right",h.x+25,1.1,h.z+15,1.1,2.2,1.1,trim);
 box(scene,h.id+"-front-wall",h.x,.8,h.z+28,50,1.6,.7,wall);
 if(h.hasPool){const water=createMaterial(scene,c,"#2b9fbd"),edge=createMaterial(scene,c,"#d9d8cf");box(scene,h.id+"-pool-edge",h.x-19,.24,h.z-19,11,.48,20,edge);box(scene,h.id+"-pool-water",h.x-19,.5,h.z-19,9.8,.08,18.8,water);box(scene,h.id+"-pool-deck",h.x-19,.12,h.z-31,17,.24,4,pave);}
 for(const side of [-1,1]){const x=h.x+side*23;box(scene,h.id+"-planter-"+side,x,.2,h.z+2,5,.35,26,soil);for(let i=0;i<3;i++){const trunk=MeshBuilder.CreateCylinder(h.id+"-tree-trunk-"+side+"-"+i,{height:3.5,diameter:.32},scene);trunk.position.set(x,2,h.z-6+i*6);trunk.material=soil;trunk.isPickable=false;const crown=MeshBuilder.CreateSphere(h.id+"-tree-crown-"+side+"-"+i,{diameter:3.6,segments:6},scene);crown.position.set(x,4.2,h.z-6+i*6);crown.material=i%2?leaf:green;crown.isPickable=false;}}
 const flowers=["#e9b8c4","#f0d36c","#b8a8df","#e7e7df"];for(let i=0;i<8;i++){const f=MeshBuilder.CreateSphere(h.id+"-flower-"+i,{diameter:.65,segments:6},scene);f.position.set(h.x-13+(i%4)*8,.55,h.z+18+Math.floor(i/4)*2);f.material=createMaterial(scene,c,flowers[i%4]);f.isPickable=false;}
}
export const cedarCrestEstatesGenerator:ChunkGenerator={
 id:"cedar-crest-estates",priority:12,
 build(scene:Scene,bounds:ChunkBounds):ChunkBuildResult|null{
  const homes=CEDAR_CREST_HOMES.filter(h=>h.x+32>=bounds.minX&&h.x-32<=bounds.maxX&&h.z+32>=bounds.minZ&&h.z-32<=bounds.maxZ);
  if(!homes.length)return null;const first=scene.meshes.length;const cache=new Map<string,StandardMaterial>();for(const home of homes)buildHome(scene,home,cache);
  const meshes=scene.meshes.slice(first);let disposed=false;const handle:ChunkHandle={dispose(){if(disposed)return;disposed=true;for(const m of meshes)if(!m.isDisposed())m.dispose(false,false);for(const mat of cache.values())if(!scene.meshes.some(m=>m.material===mat))mat.dispose(false,false);}};
  return {handle,solidAreas:homes.map(h=>({x:h.x,z:h.z,halfWidth:16,halfDepth:14})),metadata:{districtId:CEDAR_CREST_DISTRICT.id,homeCount:homes.length,homeIds:homes.map(h=>h.id),npcCount:0,vehicleCount:0}};
 }
};
export function isCedarCrestCatalogueValid():boolean{const ids=new Set(CEDAR_CREST_HOMES.map(h=>h.id));return CEDAR_CREST_HOMES.length>=12&&ids.size===CEDAR_CREST_HOMES.length&&CEDAR_CREST_HOMES.every(h=>h.hasGarage&&h.priceGhs>0&&h.bedrooms>=3&&h.bathrooms>=3)&&!CEDAR_CREST_DISTRICT.populationSimulation&&!CEDAR_CREST_DISTRICT.ambientVehicles;}
