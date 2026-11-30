import type { AkwantuoSession } from "../services/supabase";
import {
  getAkwantuoSession,
  loadAkwantuoWorldSave,
  saveAkwantuoWorldSave
} from "../services/supabase";

const LOCAL_SAVE_KEY = "akwantuo.world.save.v1";

export interface AkwantuoWorldSave {
  schema_version: 1;
  player: { x: number; z: number };
  vehicle: { x: number; z: number; yaw: number };
  world_clock_seconds: number;
  first_journey_complete: boolean;
  camera: { yaw: number; pitch: number };
  saved_at: string;
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseAkwantuoWorldSave(value: unknown): AkwantuoWorldSave | null {
  if (!value || typeof value !== "object") return null;
  const save = value as Partial<AkwantuoWorldSave>;
  if (save.schema_version !== 1 || !save.player || !save.vehicle || !save.camera) return null;
  const { player, vehicle, camera } = save;
  if (!finite(player.x) || !finite(player.z) || !finite(vehicle.x) || !finite(vehicle.z) ||
      !finite(vehicle.yaw) || !finite(camera.yaw) || !finite(camera.pitch) ||
      !finite(save.world_clock_seconds) || typeof save.first_journey_complete !== "boolean") return null;
  if (Math.abs(player.x) > 13000 || Math.abs(player.z) > 8500 ||
      Math.abs(vehicle.x) > 13000 || Math.abs(vehicle.z) > 8500 ||
      save.world_clock_seconds < 0 || save.world_clock_seconds >= 86400 ||
      camera.pitch < -2 || camera.pitch > 30) return null;
  const savedAt = typeof save.saved_at === "string" && Number.isFinite(Date.parse(save.saved_at))
    ? save.saved_at
    : new Date(0).toISOString();
  return {
    schema_version: 1,
    player: { x: player.x, z: player.z },
    vehicle: { x: vehicle.x, z: vehicle.z, yaw: vehicle.yaw },
    world_clock_seconds: save.world_clock_seconds,
    first_journey_complete: save.first_journey_complete,
    camera: { yaw: camera.yaw, pitch: camera.pitch },
    saved_at: savedAt
  };
}

export function readLocalWorldSave(): AkwantuoWorldSave | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_SAVE_KEY);
    return raw ? parseAkwantuoWorldSave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeLocalWorldSave(value: AkwantuoWorldSave): void {
  try {
    window.localStorage.setItem(LOCAL_SAVE_KEY, JSON.stringify(value));
  } catch (error) {
    console.warn("[AKWANTUO] Local world save could not be written", error);
  }
}

export async function loadCloudWorldSave(session?: AkwantuoSession): Promise<AkwantuoWorldSave | null> {
  const activeSession = session ?? await getAkwantuoSession();
  if (!activeSession) return null;
  const envelope = await loadAkwantuoWorldSave(activeSession);
  if (!envelope?.save_data) return null;
  const parsed = parseAkwantuoWorldSave(envelope.save_data);
  if (!parsed) return null;
  const cloudTime = Date.parse(envelope.updated_at);
  return Number.isFinite(cloudTime)
    ? { ...parsed, saved_at: new Date(cloudTime).toISOString() }
    : parsed;
}

export async function writeCloudWorldSave(value: AkwantuoWorldSave): Promise<boolean> {
  const session = await getAkwantuoSession();
  if (!session) return false;
  await saveAkwantuoWorldSave(session, value as unknown as Record<string, unknown>);
  return true;
}
