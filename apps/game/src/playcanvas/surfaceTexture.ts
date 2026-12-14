export function getSurfaceGrainChannel(amplitude: number, randomValue: number): number {
  const normalizedRandom = Math.max(0, Math.min(1, randomValue));
  const safeAmplitude = Math.max(0, amplitude);
  return Math.max(0, Math.min(255, Math.round(255 - normalizedRandom * safeAmplitude)));
}
