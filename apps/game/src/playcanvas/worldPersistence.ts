import type { AkwantuoSession } from "../services/supabase";
import { getAkwantuoSession, loadAkwantuoWorldSave, saveAkwantuoWorldSave } from "../services/supabase";
const LOCAL_SAVE_KEY="akwantuo.world.save.v1";
export interface AkwantuoWorldSave{schema_version:1;player:{x:number;z:number};vehicle:{x:number;z:number;yaw:number};world_clock_seconds:number;first_journey_complete:boolean;camera:{yaw:number;pitch:number};saved_at:string;}
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v);
export function parseAkwantuoWorldSave(value:unknown):AkwantuoWorldSave|null{
 if(!value||typeof value!=="object")return null;const s=value as Partial<AkwantuoWorldSave>;if(s.schema_version!==1||!s.player||!s.vehicle||!s.camera)return null;
 const{player:p,vehicle:v,camera:c}=s;if(!finite(p.x)||!finite(p.z)||!finite(v.x)||!finite(v.z)||!finite(v.yaw)||!finite(c.yaw)||!finite(c.pitch)||!finite(s.world_clock_seconds)||typeof s.first_journey_complete!=="boolean")return null;
 if(Math.abs(p.x)>13000||Math.abs(p.z)>8500||Math.abs(v.x)>13000||Math.abs(v.z)>8500||s.world_clock_seconds<0||s.world_clock_seconds>=86400||c.pitch< -2||c.pitch>30)return null;
 const saved=typeof s.saved_at==="string"&&Number.isFinite(Date.parse(s.saved_at))?s.saved_at:new Date(0).toISOString();
 return{schema_version:1,player:{x:p.x,z:p.z},vehicle:{x:v.x,z:v.z,yaw:v.yaw},world_clock_seconds:s.world_clock_seconds,first_journey_complete:s.first_journey_complete,camera:{yaw:c.yaw,pitch:c.pitch},saved_at:saved};
}
export function readLocalWorldSave():AkwantuoWorldSave|null{try{const raw=window.localStorage.getItem(LOCAL_SAVE_KEY);return raw?parseAkwantuoWorldSave(JSON.parse(raw)):null;}catch{return null;}}
export function writeLocalWorldSave(v:AkwantuoWorldSave):void{try{window.localStorage.setItem(LOCAL_SAVE_KEY,JSON.stringify(v));}catch(e){console.warn("[AKWANTUO] Local save failed",e);}}
export async function loadCloudWorldSave(session?:AkwantuoSession):Promise<AkwantuoWorldSave|null>{const s=session??await getAkwantuoSession();if(!s)return null;const e=await loadAkwantuoWorldSave(s);if(!e?.save_data)return null;const p=parseAkwantuoWorldSave(e.save_data);if(!p)return null;const t=Date.parse(e.updated_at);return Number.isFinite(t)?{...p,saved_at:new Date(t).toISOString()}:p;}
export async function writeCloudWorldSave(v:AkwantuoWorldSave):Promise<boolean>{const s=await getAkwantuoSession();if(!s)return false;await saveAkwantuoWorldSave(s,v as unknown as Record<string,unknown>);return true;}
