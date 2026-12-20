import type { AkwantuoSession, PropertyAccessDecision } from "../services/supabase";

export type PropertyEntranceAuthorizationResult =
  | { status: "authorized"; decision: PropertyAccessDecision; notice: string }
  | { status: "denied"; decision: PropertyAccessDecision; notice: string }
  | { status: "unauthenticated"; notice: string }
  | { status: "blocked"; notice: string }
  | { status: "error"; error: unknown; notice: string };

export function authorizePropertyEntrance(input: {
  propertyId: string;
  entranceId: string;
  getSession: () => Promise<AkwantuoSession | null>;
  checkAccess: (session: AkwantuoSession, propertyId: string, entranceId: string) => Promise<PropertyAccessDecision>;
}): Promise<PropertyEntranceAuthorizationResult>;
