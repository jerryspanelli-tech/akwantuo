export function formatRemainingDistance(distanceM: number): string {
  if (!Number.isFinite(distanceM) || distanceM < 0) return "—";
  if (distanceM < 1000) return `${Math.ceil(distanceM)} M REMAINING`;
  return `${(distanceM / 1000).toFixed(1)} KM REMAINING`;
}
