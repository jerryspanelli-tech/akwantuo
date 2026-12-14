export function formatSpeedometerKmh(speedMetersPerSecond: number): string {
  if (!Number.isFinite(speedMetersPerSecond)) return "0";
  return String(Math.round(Math.abs(speedMetersPerSecond) * 3.6));
}

export function isVehicleGlassMaterialName(name: string): boolean {
  return /glass|window|windscreen|windshield|glazing/i.test(name);
}
