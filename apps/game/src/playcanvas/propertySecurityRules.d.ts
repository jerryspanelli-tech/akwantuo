import type { PropertyAccessDecision } from "../services/supabase";
export function isPropertyEntryAllowed(decision: PropertyAccessDecision | null | undefined): boolean;
export function propertyAccessNotice(decision: PropertyAccessDecision | null | undefined): string;
