import {
  getAccraGeographicControlPoint,
  geographicAccraPointToWorld
} from "./geographicAccraReference.ts";

export interface LandmarkFootprint {
  readonly x: number;
  readonly z: number;
  readonly id: string;
  readonly label: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly latitude: number;
  readonly longitude: number;
  readonly sourceUrl: string;
}

/** Footprints preserve their authored sizes while their centres use WGS84 projection. */
function defineFootprint(
  id: string,
  label: string,
  bounds: Readonly<{ minX: number; maxX: number; minZ: number; maxZ: number }>
): LandmarkFootprint {
  const control = getAccraGeographicControlPoint(id);
  if (!control) throw new Error("Missing geographic control point for landmark: " + id);
  const point = geographicAccraPointToWorld(control);
  return {
    id, label,
    x: point.x,
    z: point.z,
    minX: point.x + bounds.minX,
    maxX: point.x + bounds.maxX,
    minZ: point.z + bounds.minZ,
    maxZ: point.z + bounds.maxZ,
    latitude: control.latitude,
    longitude: control.longitude,
    sourceUrl: control.sourceUrl
  };
}

export const GREATER_ACCRA_LANDMARK_FOOTPRINTS: readonly LandmarkFootprint[] = [
  defineFootprint("villaggio-vista", "Villaggio Vista", { minX: -70, maxX: 70, minZ: -60, maxZ: 60 }),
  defineFootprint("the-signature", "The Signature", { minX: -70, maxX: 70, minZ: -75, maxZ: 75 }),
  defineFootprint("accra-mall", "Accra Mall", { minX: -100, maxX: 100, minZ: -100, maxZ: 100 }),
  defineFootprint("kotoka-airport", "Kotoka Airport", { minX: -120, maxX: 430, minZ: -50, maxZ: 140 }),
  defineFootprint("accra-sports-stadium", "Accra Sports Stadium", { minX: -110, maxX: 110, minZ: -100, maxZ: 100 }),
  defineFootprint("university-of-ghana", "University of Ghana", { minX: -70, maxX: 190, minZ: -70, maxZ: 70 }),
  defineFootprint("kwame-nkrumah-memorial", "Kwame Nkrumah Memorial Park", { minX: -60, maxX: 60, minZ: -60, maxZ: 60 }),
  defineFootprint("national-theatre", "National Theatre", { minX: -70, maxX: 70, minZ: -70, maxZ: 70 }),
  defineFootprint("black-star-square", "Black Star Square / Independence Square", { minX: -80, maxX: 80, minZ: -140, maxZ: -60 }),
  defineFootprint("jamestown-lighthouse", "Jamestown Lighthouse", { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }),
  defineFootprint("osu-castle", "Osu Castle (Christiansborg Castle)", { minX: -80, maxX: 80, minZ: -60, maxZ: 60 }),
  defineFootprint("accra-arts-centre", "Accra Arts Centre", { minX: -30, maxX: 30, minZ: -40, maxZ: 40 })
];
