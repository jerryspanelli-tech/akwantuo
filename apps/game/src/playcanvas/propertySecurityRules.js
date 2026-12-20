/** Fail-closed helpers for property entrance authorization. The server RPC remains authoritative. */
export function isPropertyEntryAllowed(decision) {
  if (!decision || typeof decision !== "object") return false;
  if (decision.allowed !== true) return false;
  return decision.is_owner === true || decision.reason === "owner" || decision.reason === "trusted_guest";
}
export function propertyAccessNotice(decision) {
  switch (decision?.reason) {
    case "property_locked": return "This property is locked by its owner.";
    case "entrance_locked": return "This entrance is locked by its owner.";
    case "no_permission": return "You do not have permission to enter this property.";
    case "owner":
    case "trusted_guest": return "Access verified.";
    default: return "Property access could not be verified. Entry blocked.";
  }
}
