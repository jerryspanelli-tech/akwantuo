export type PropertyTransitionPosition = Readonly<{ x: number; y: number; z: number }>;
export type PropertyTransitionPlayer = {
  getPosition(): PropertyTransitionPosition;
  setPosition(x: number, y: number, z: number): void;
};
export type PropertyTransitionRoot = {
  enabled: boolean;
  setEnabled(enabled: boolean): void;
};
export type PropertyTransitionResult =
  | { status: "entered"; propertyId: string; entranceId: string }
  | { status: "exited"; propertyId: string }
  | { status: "already_inside" | "unauthorized" | "invalid_transition_data" | "invalid_player_position" | "not_inside" }
  | { status: "transition_error"; error: unknown };
export function createPropertyInteriorTransition(): {
  readonly activeProperty: Readonly<{ propertyId: string; entranceId: string }> | null;
  enter(input: {
    authorization: { status?: string } | null;
    propertyId: string;
    entranceId: string;
    player: PropertyTransitionPlayer;
    interiorRoot: PropertyTransitionRoot;
    interiorSpawn: PropertyTransitionPosition;
    exteriorReturnPosition: PropertyTransitionPosition;
  }): PropertyTransitionResult;
  exit(): PropertyTransitionResult;
};
