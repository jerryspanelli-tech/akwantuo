export type VehicleModelAsset = Readonly<{
  id: string;
  name: string;
  kind: "city_bus" | "cargo_tricycle" | "motorcycle" | "delivery_van" | "fire_engine" | "rigid_truck";
  glbUrl: string;
  source: "3d-studio";
  integrationStatus: "generated_not_runtime_integrated";
}>;

/**
 * Generated vehicle GLBs currently available for Akwantuo.
 * These are model sources only: no claim is made about rigging, collision,
 * interiors, animation, or in-game integration.
 */
export const AKWANTUO_VEHICLE_MODEL_ASSETS: readonly VehicleModelAsset[] = [
  {
    id: "ghana-city-bus-01",
    name: "Metro city bus",
    kind: "city_bus",
    glbUrl: "https://3dj-neuraldeepnet.on.adaptive.ai/cdn/3dj-generated/nvidia-trellis-nim-1797440793813-decf3195-248a-4296-aa85-af9c8607ead7.glb",
    source: "3d-studio",
    integrationStatus: "generated_not_runtime_integrated"
  },
  {
    id: "ghana-cargo-tricycle-01",
    name: "Cargo 3 motor tricycle",
    kind: "cargo_tricycle",
    glbUrl: "https://3dj-neuraldeepnet.on.adaptive.ai/cdn/3dj-generated/nvidia-trellis-nim-1797440867159-a1abb261-20f2-4e16-bcb3-d9f6d52a2db5-clean.glb",
    source: "3d-studio",
    integrationStatus: "generated_not_runtime_integrated"
  },
  {
    id: "ghana-delivery-van-01",
    name: "Express delivery van",
    kind: "delivery_van",
    glbUrl: "https://3dj-neuraldeepnet.on.adaptive.ai/cdn/3dj-generated/nvidia-trellis-nim-1797441013190-37280267-babe-442e-8043-dc45a38c4549.glb",
    source: "3d-studio",
    integrationStatus: "generated_not_runtime_integrated"
  },
  {
    id: "ghana-fire-engine-01",
    name: "Fire and rescue engine",
    kind: "fire_engine",
    glbUrl: "https://3dj-neuraldeepnet.on.adaptive.ai/cdn/3dj-generated/nvidia-trellis-nim-1797441106261-4f269c15-c7d0-431e-935d-6a55d19c5958-clean.glb",
    source: "3d-studio",
    integrationStatus: "generated_not_runtime_integrated"
  },
  {
    id: "ghana-dump-truck-01",
    name: "Construction dump truck",
    kind: "rigid_truck",
    glbUrl: "https://3dj-neuraldeepnet.on.adaptive.ai/cdn/3dj-generated/nvidia-trellis-nim-1797441115495-40eb6d11-9af4-481f-9d46-80f60facafea-clean.glb",
    source: "3d-studio",
    integrationStatus: "generated_not_runtime_integrated"
  },
  {
    id: "ghana-commuter-motorcycle-01",
    name: "Urban commuter motorcycle",
    kind: "motorcycle",
    glbUrl: "https://3dj-neuraldeepnet.on.adaptive.ai/cdn/3dj-generated/nvidia-trellis-nim-1797441248020-c138fc79-1f05-47fd-9d24-ccc6987e6a1a.glb",
    source: "3d-studio",
    integrationStatus: "generated_not_runtime_integrated"
  }
] as const;

export function getVehicleModelAsset(id: string): VehicleModelAsset | undefined {
  return AKWANTUO_VEHICLE_MODEL_ASSETS.find((asset) => asset.id === id);
}

export function isVehicleModelAssetCatalogueValid(): boolean {
  const ids = AKWANTUO_VEHICLE_MODEL_ASSETS.map((asset) => asset.id);
  return new Set(ids).size === ids.length &&
    AKWANTUO_VEHICLE_MODEL_ASSETS.every((asset) =>
      asset.id.trim().length > 0 &&
      asset.name.trim().length > 0 &&
      asset.glbUrl.startsWith("https://") &&
      asset.glbUrl.endsWith(".glb") &&
      asset.integrationStatus === "generated_not_runtime_integrated"
    );
}
