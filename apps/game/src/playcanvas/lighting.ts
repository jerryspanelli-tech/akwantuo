export interface LightingState {
  daylight: number;
  night: number;
  sunIntensity: number;
  moonIntensity: number;
  ambient: { r: number; g: number; b: number };
  sky: { r: number; g: number; b: number };
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function getLightingState(hourOfDay: number): LightingState {
  const solarAngle = ((hourOfDay - 6) / 12) * Math.PI;
  const sunElevation = Math.sin(solarAngle);
  const daylightRaw = clamp((sunElevation + 0.14) / 0.38, 0, 1);
  const daylight = daylightRaw * daylightRaw * (3 - 2 * daylightRaw);
  const night = 1 - daylight;
  const starFade = clamp((night - 0.35) / 0.5, 0, 1);

  return {
    daylight,
    night,
    sunIntensity: 0.025 + daylight * 1.45,
    // A stronger cool fill keeps roads, buildings and the player readable,
    // while remaining substantially dimmer than daytime illumination.
    moonIntensity: 0.025 + night * 0.72,
    ambient: {
      r: 0.24 + daylight * 0.24 + starFade * 0.025,
      g: 0.28 + daylight * 0.17 + starFade * 0.035,
      b: 0.36 + daylight * 0.04 + starFade * 0.075
    },
    sky: {
      r: 0.006 + daylight * 0.57 + starFade * 0.018,
      g: 0.012 + daylight * 0.66 + starFade * 0.025,
      b: 0.035 + daylight * 0.68 + starFade * 0.055
    }
  };
}
