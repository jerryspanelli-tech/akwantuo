export type MobilePerformanceProfile = Readonly<{
  maxPixelRatio: number;
  worldTextureSize: number;
  roadLoadRadius: number;
  roadUnloadRadius: number;
  maxConcurrentRoadLoads: number;
  maxRiggedPedestrians: number;
  maxDetailedTrafficModels: number;
  castDistrictShadows: boolean;
}>;

/**
 * Conservative rendering budget for older touch devices such as iPhone 8 Plus.
 * Desktop keeps the existing visual and population settings unchanged.
 */
export function getMobilePerformanceProfile(isTouchDevice: boolean): MobilePerformanceProfile {
  if (isTouchDevice) {
    return {
      maxPixelRatio: 0.65,
      worldTextureSize: 128,
      roadLoadRadius: 550,
      roadUnloadRadius: 850,
      maxConcurrentRoadLoads: 1,
      maxRiggedPedestrians: 3,
      maxDetailedTrafficModels: 2,
      castDistrictShadows: false
    };
  }

  return {
    maxPixelRatio: 1.6,
    worldTextureSize: 256,
    roadLoadRadius: 850,
    roadUnloadRadius: 1250,
    maxConcurrentRoadLoads: 1,
    maxRiggedPedestrians: 6,
    maxDetailedTrafficModels: 4,
    castDistrictShadows: true
  };
}
