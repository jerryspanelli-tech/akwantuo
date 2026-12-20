import { isPropertyEntryAllowed, propertyAccessNotice } from "./propertySecurityRules.js";

/**
 * Resolve a property entrance authorization using the current authenticated
 * session and the server RPC. This helper never opens a door or changes scene
 * state; callers may do that only after receiving status "authorized".
 */
export async function authorizePropertyEntrance({
  propertyId,
  entranceId,
  getSession,
  checkAccess
}) {
  const property = String(propertyId ?? "").trim();
  const entrance = String(entranceId ?? "").trim();
  if (!property || !entrance || typeof getSession !== "function" || typeof checkAccess !== "function") {
    return { status: "blocked", notice: "Property access could not be verified. Entry blocked." };
  }

  try {
    const session = await getSession();
    if (!session) {
      return { status: "unauthenticated", notice: "Sign in to access player-owned properties." };
    }
    const decision = await checkAccess(session, property, entrance);
    if (!isPropertyEntryAllowed(decision)) {
      return { status: "denied", decision, notice: propertyAccessNotice(decision) };
    }
    return { status: "authorized", decision, notice: "Access verified." };
  } catch (error) {
    return {
      status: "error",
      error,
      notice: "Property access could not be verified. Entry blocked."
    };
  }
}
