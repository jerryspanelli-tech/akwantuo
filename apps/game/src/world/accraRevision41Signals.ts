import type { MapPoint } from "./greaterAccraLayout";

export type AccraRevision41SignalPole = Readonly<MapPoint & {
  id: string;
  crossingId: string;
  phaseOffset: number;
}>;

/** Existing signal-pole positions extracted from the Revision 41 Blender scene. */
export const ACCRA_REVISION_41_SIGNAL_POLES: readonly AccraRevision41SignalPole[] = [
  { id: "dzorwulu-northwest", crossingId: "dzorwulu-airport-link", x: -268.53, z: 337.58, phaseOffset: 0 },
  { id: "dzorwulu-southeast", crossingId: "dzorwulu-airport-link", x: -280.55, z: 325.56, phaseOffset: 0 },
  { id: "nima-northwest", crossingId: "nima-commercial-loop", x: -389.85, z: 258.85, phaseOffset: 8 },
  { id: "nima-southeast", crossingId: "nima-commercial-loop", x: -383.76, z: 242.98, phaseOffset: 8 },
  { id: "osu-northwest", crossingId: "osu-commercial-loop", x: -318.43, z: 631.72, phaseOffset: 16 },
  { id: "osu-southeast", crossingId: "osu-commercial-loop", x: -316.36, z: 614.84, phaseOffset: 16 },
  { id: "east-legon-northwest", crossingId: "east-legon-west-east-spine", x: 34.16, z: 394.61, phaseOffset: 24 },
  { id: "east-legon-southeast", crossingId: "east-legon-west-east-spine", x: 31.21, z: 377.87, phaseOffset: 24 }
];
