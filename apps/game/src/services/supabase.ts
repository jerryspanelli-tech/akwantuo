import type { CharacterAppearance } from "../character/appearance";
import { AKWANTUO_AUTH_REDIRECT_URL, parseEmailConfirmationHash } from "./authRedirect";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://zqdxorjlmwaqyxtguqpb.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_gjoKeAb488wlfNVywbG36Q_GtoUjdAQ";
const SESSION_KEY = "akwantuo.auth.session.v1";
const SIGNIN_COOLDOWN_KEY = "akwantuo.auth.signin.cooldown.v1";
const SIGNIN_TAB_GUARD_KEY = "akwantuo.auth.signin.last-attempt.v1";
const EMAIL_COOLDOWN_KEY = "akwantuo.auth.email.cooldown.v1";
const EMAIL_LAST_ATTEMPT_KEY = "akwantuo.auth.email.last-attempt.v1";
let emailRequestPromise: Promise<void> | null = null;

let signInPromise: Promise<AkwantuoSession> | null = null;

class SupabaseAuthError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = "SupabaseAuthError";
  }
}

export interface AkwantuoUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown>;
}

export interface AkwantuoSession {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
  user: AkwantuoUser;
}

export interface PlayerProfile {
  id: string;
  display_name: string;
  gender: "male" | "female";
  age: number | null;
  look: CharacterAppearance;
  game_save: Record<string, unknown>;
}

let sessionRefreshPromise: Promise<AkwantuoSession | null> | null = null;

function readStoredSession(): AkwantuoSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) as AkwantuoSession : null;
  } catch {
    return null;
  }
}

function storeSession(session: AkwantuoSession | null): void {
  try {
    if (session) window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Authentication still works for this tab if persistent browser storage is unavailable.
  }
}

async function request<T>(path: string, init: RequestInit = {}, accessToken?: string): Promise<T> {
  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init.headers
    }
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    const message = typeof payload.message === "string" ? payload.message
      : typeof payload.msg === "string" ? payload.msg
      : typeof payload.error_description === "string" ? payload.error_description
      : typeof payload.error === "string" ? payload.error
      : `Supabase request failed (${response.status})`;
    const code = typeof payload.error_code === "string" ? payload.error_code
      : typeof payload.code === "string" ? payload.code : undefined;
    throw new SupabaseAuthError(message, response.status, code);
  }
  return payload as T;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

export async function getAkwantuoSession(): Promise<AkwantuoSession | null> {
  const session = readStoredSession();
  if (!session) return null;
  if (session.expires_at && session.expires_at > Math.floor(Date.now() / 1000) + 60) return session;
  if (!session.refresh_token) {
    storeSession(null);
    return null;
  }

  // Supabase refresh tokens rotate on use. Share one refresh request across
  // concurrent callers so HUD and property panels cannot invalidate each other.
  if (!sessionRefreshPromise) {
    sessionRefreshPromise = (async () => {
      const latest = readStoredSession();
      if (!latest) return null;
      if (latest.expires_at && latest.expires_at > Math.floor(Date.now() / 1000) + 60) return latest;
      if (!latest.refresh_token) {
        storeSession(null);
        return null;
      }
      try {
        const refreshed = await request<Omit<AkwantuoSession, "user"> & { user?: AkwantuoUser; expires_in?: number }>(
          "/auth/v1/token?grant_type=refresh_token",
          { method: "POST", body: JSON.stringify({ refresh_token: latest.refresh_token }) }
        );
        const nextSession = { ...refreshed, expires_at: refreshed.expires_at ?? Math.floor(Date.now() / 1000) + (refreshed.expires_in ?? 3600), user: refreshed.user ?? latest.user };
        storeSession(nextSession);
        return nextSession;
      } catch {
        storeSession(null);
        return null;
      }
    })().finally(() => { sessionRefreshPromise = null; });
  }
  return sessionRefreshPromise;
}
export async function signInAkwantuo(email: string, password: string): Promise<AkwantuoSession> {
  if (signInPromise) return signInPromise;

  const now = Date.now();
  try {
    const cooldownUntil = Number(window.localStorage.getItem(SIGNIN_COOLDOWN_KEY) || 0);
    if (cooldownUntil > now) {
      const seconds = Math.ceil((cooldownUntil - now) / 1000);
      throw new Error(`Too many sign-in attempts. Please wait about ${Math.ceil(seconds / 60)} minute(s) before trying again.`);
    }
    const lastAttempt = Number(window.localStorage.getItem(SIGNIN_TAB_GUARD_KEY) || 0);
    if (now - lastAttempt < 3000) {
      throw new Error("Sign-in is already being submitted. Please wait a moment.");
    }
    window.localStorage.setItem(SIGNIN_TAB_GUARD_KEY, String(now));
  } catch (error) {
    if (error instanceof Error && error.message.includes("Too many sign-in attempts")) throw error;
    if (error instanceof Error && error.message.includes("already being submitted")) throw error;
    // If browser storage is unavailable, continue with the in-tab request guard.
  }

  signInPromise = (async () => {
    try {
      const result = await request<AkwantuoSession & { expires_in?: number }>(
        "/auth/v1/token?grant_type=password",
        { method: "POST", body: JSON.stringify({ email: email.trim(), password }) }
      );
      const session: AkwantuoSession = { ...result, expires_at: result.expires_at ?? Math.floor(Date.now() / 1000) + (result.expires_in ?? 3600) };
      storeSession(session);
      try { window.localStorage.removeItem(SIGNIN_COOLDOWN_KEY); } catch { /* storage may be unavailable */ }
      return session;
    } catch (error) {
      if (error instanceof SupabaseAuthError && error.status === 429) {
        const retryUntil = Date.now() + 60 * 1000;
        try { window.localStorage.setItem(SIGNIN_COOLDOWN_KEY, String(retryUntil)); } catch { /* storage may be unavailable */ }
        throw new Error("Supabase has temporarily limited sign-in requests from this connection. Wait 60 seconds before trying again. Repeated taps will not clear the limit.");
      }
      throw error;
    } finally {
      signInPromise = null;
    }
  })();
  return signInPromise;
}

export async function signUpAkwantuo(email: string, password: string, displayName: string): Promise<{ session: AkwantuoSession | null; confirmationRequired: boolean }> {
  reserveAuthEmailAttempt();
  let result: { access_token?: string; refresh_token?: string; expires_at?: number; expires_in?: number; user: AkwantuoUser };
  try {
    result = await request<{ access_token?: string; refresh_token?: string; expires_at?: number; expires_in?: number; user: AkwantuoUser }>(
      `/auth/v1/signup?redirect_to=${encodeURIComponent(AKWANTUO_AUTH_REDIRECT_URL)}`,
      { method: "POST", body: JSON.stringify({ email: email.trim(), password, data: { display_name: displayName.trim() } }) }
    );
  } catch (error) {
    if (error instanceof SupabaseAuthError && error.status === 429) {
      storeAuthEmailCooldown();
      throw new Error("AKWANTUO email sending is temporarily rate-limited. Wait at least 60 seconds before trying again. Supabase may keep the project-wide email limit active longer.");
    }
    throw error;
  }
  if (!result.access_token || !result.refresh_token) {
    return { session: null, confirmationRequired: true };
  }
  const session: AkwantuoSession = {
    access_token: result.access_token,
    refresh_token: result.refresh_token,
    expires_at: result.expires_at ?? Math.floor(Date.now() / 1000) + (result.expires_in ?? 3600),
    user: result.user
  };
  storeSession(session);
  return { session, confirmationRequired: false };
}

export async function signOutAkwantuo(): Promise<void> {
  const session = readStoredSession();
  try {
    if (session?.access_token) {
      // Keep other signed-in devices active; this is a device-local logout.
      await request<unknown>("/auth/v1/logout?scope=local", { method: "POST" }, session.access_token);
    }
  } finally {
    storeSession(null);
  }
}

function reserveAuthEmailAttempt(): void {
  const now = Date.now();
  try {
    const cooldownUntil = Number(window.localStorage.getItem(EMAIL_COOLDOWN_KEY) || 0);
    if (cooldownUntil > now) {
      const seconds = Math.ceil((cooldownUntil - now) / 1000);
      throw new Error(`Email requests are temporarily paused. Please wait ${seconds} seconds before requesting another email.`);
    }
    const lastAttempt = Number(window.localStorage.getItem(EMAIL_LAST_ATTEMPT_KEY) || 0);
    if (now - lastAttempt < 60 * 1000) {
      const seconds = Math.ceil((60 * 1000 - (now - lastAttempt)) / 1000);
      throw new Error(`Please wait ${seconds} seconds before requesting another AKWANTUO email.`);
    }
    window.localStorage.setItem(EMAIL_LAST_ATTEMPT_KEY, String(now));
  } catch (error) {
    if (error instanceof Error && (error.message.includes("Email requests are temporarily paused") ||
      error.message.includes("Please wait"))) throw error;
    // Continue if browser storage is unavailable.
  }
}

function storeAuthEmailCooldown(): void {
  try { window.localStorage.setItem(EMAIL_COOLDOWN_KEY, String(Date.now() + 60 * 1000)); } catch { /* storage may be unavailable */ }
}

/**
 * Serialize all outgoing auth-email requests and apply one shared cooldown.
 * Supabase email quotas are project-wide, so reset and confirmation emails
 * must not independently hammer the same project limit.
 */
async function sendAuthEmail(path: string, body: Record<string, string>): Promise<void> {
  if (emailRequestPromise) return emailRequestPromise;

  reserveAuthEmailAttempt();

  emailRequestPromise = (async () => {
    try {
      await request<unknown>(path, { method: "POST", body: JSON.stringify(body) });
    } catch (error) {
      if (error instanceof SupabaseAuthError && error.status === 429) {
        storeAuthEmailCooldown();
        throw new Error("Supabase has temporarily limited AKWANTUO email requests. Wait at least 60 seconds before trying again. The provider's limit may last longer.");
      }
      throw error;
    } finally {
      emailRequestPromise = null;
    }
  })();
  return emailRequestPromise;
}

/** Send a Supabase password-recovery email back to the active game route. */
export async function sendAkwantuoPasswordReset(email: string): Promise<void> {
  const redirectTo = AKWANTUO_AUTH_REDIRECT_URL;
  await sendAuthEmail(`/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`, {
    email: email.trim()
  });
}

/** Resend the signup confirmation email without exposing account existence in the UI. */
export async function resendAkwantuoConfirmation(email: string): Promise<void> {
  await sendAuthEmail(`/auth/v1/resend?redirect_to=${encodeURIComponent(AKWANTUO_AUTH_REDIRECT_URL)}`, {
    type: "signup",
    email: email.trim()
  });
}

/** Complete the signup/invite confirmation redirect and persist the new session. */
export async function completeAkwantuoEmailConfirmation(): Promise<AkwantuoSession | null> {
  const tokens = parseEmailConfirmationHash(window.location.hash);
  if (!tokens) return null;

  const user = await request<AkwantuoUser>("/auth/v1/user", { method: "GET" }, tokens.accessToken);
  const session: AkwantuoSession = {
    access_token: tokens.accessToken,
    refresh_token: tokens.refreshToken,
    expires_at: Math.floor(Date.now() / 1000) + tokens.expiresIn,
    user
  };
  storeSession(session);
  window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
  return session;
}

/** Complete the password-reset redirect created by Supabase Auth. */
export async function completeAkwantuoPasswordRecovery(password: string): Promise<AkwantuoSession> {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  const expiresIn = Number(params.get("expires_in") || 3600);
  if (params.get("type") !== "recovery" || !accessToken || !refreshToken) {
    throw new Error("This password-reset link is missing or has expired. Request a new one.");
  }
  const user = await request<AkwantuoUser>("/auth/v1/user", { method: "GET" }, accessToken);
  await request<AkwantuoUser>("/auth/v1/user", {
    method: "PUT",
    body: JSON.stringify({ password })
  }, accessToken);
  const session: AkwantuoSession = {
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    user
  };
  storeSession(session);
  window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
  return session;
}

export async function loadPlayerProfile(session: AkwantuoSession): Promise<PlayerProfile | null> {
  const rows = await request<PlayerProfile[]>(
    `/rest/v1/player_profiles?id=eq.${encodeURIComponent(session.user.id)}&select=id,display_name,gender,age,look,game_save`,
    { method: "GET" },
    session.access_token
  );
  return rows[0] ?? null;
}

export async function savePlayerProfile(
  session: AkwantuoSession,
  appearance: CharacterAppearance,
  displayName?: string
): Promise<void> {
  const payload = {
    id: session.user.id,
    display_name: displayName?.trim() || String(session.user.user_metadata?.display_name || session.user.email?.split("@")[0] || "Citizen"),
    gender: appearance.presentation === "feminine" ? "female" : "male",
    age: appearance.age,
    look: appearance,
    game_save: { schema_version: 1, last_saved_at: new Date().toISOString() }
  };
  await request<unknown>(
    "/rest/v1/player_profiles?on_conflict=id",
    {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(payload)
    },
    session.access_token
  );
}

export interface EconomyState {
  wallet: { balance_pesewas: number } | null;
  inventory: Array<{ product_id: string; name: string; quantity: number }>;
  owned_assets: Array<{ asset_id: string; name: string; asset_type: string; purchased_at: string }>;
}

export interface ShopProductRecord {
  product_id: string;
  name: string;
  category: string;
  price_pesewas: number;
  stock_quantity: number;
}

export async function loadEconomyState(session: AkwantuoSession): Promise<EconomyState> {
  return request<EconomyState>("/rest/v1/rpc/akwantuo_get_economy_state", {
    method: "POST",
    body: "{}"
  }, session.access_token);
}

export async function loadShopProducts(session: AkwantuoSession): Promise<ShopProductRecord[]> {
  return request<ShopProductRecord[]>(
    "/rest/v1/shop_products?select=product_id,name,category,price_pesewas,stock_quantity&order=category,name",
    { method: "GET" },
    session.access_token
  );
}

export async function purchaseShopItems(
  session: AkwantuoSession,
  items: Array<{ product_id: string; quantity: number }>
): Promise<{ transaction_id: number; total_pesewas: number; balance_pesewas: number; items: unknown[] }> {
  return request("/rest/v1/rpc/akwantuo_purchase_retail", {
    method: "POST",
    body: JSON.stringify({ p_items: items })
  }, session.access_token);
}

export async function purchaseGameAsset(
  session: AkwantuoSession,
  assetId: string
): Promise<{ owned_asset_id: number; asset_id: string; name: string; price_pesewas: number; balance_pesewas: number }> {
  return request("/rest/v1/rpc/akwantuo_purchase_asset", {
    method: "POST",
    body: JSON.stringify({ p_asset_id: assetId })
  }, session.access_token);
}

export interface ResidentialPropertyListing {
  property_id: string;
  property_name: string;
  property_type: "house" | "apartment" | "villa" | "estate";
  world_asset_key: string;
  price_pesewas: number;
  active: boolean;
}

export interface PropertyPurchaseReceipt {
  property_id: string;
  property_name: string;
  property_type: ResidentialPropertyListing["property_type"];
  world_asset_key: string;
  transaction_id: number;
  price_pesewas: number;
  balance_pesewas: number;
  is_locked: true;
}

/** Load only live residential listings; unpublished catalogue entries remain hidden by RLS. */
export async function loadResidentialPropertyCatalog(
  session: AkwantuoSession
): Promise<ResidentialPropertyListing[]> {
  return request<ResidentialPropertyListing[]>(
    "/rest/v1/residential_property_catalog?active=eq.true&select=property_id,property_name,property_type,world_asset_key,price_pesewas,active&order=property_name",
    { method: "GET" },
    session.access_token
  );
}

/** Purchase by catalogue ID only; price, owner and property metadata are server-authoritative. */
export async function purchaseResidentialProperty(
  session: AkwantuoSession,
  propertyId: string
): Promise<PropertyPurchaseReceipt> {
  return request<PropertyPurchaseReceipt>("/rest/v1/rpc/akwantuo_purchase_property", {
    method: "POST",
    body: JSON.stringify({ p_property_id: propertyId })
  }, session.access_token);
}


export interface PropertySecurityRecord {
  property_id: string;
  owner_id: string;
  property_name: string;
  property_type: "house" | "apartment" | "villa" | "estate";
  is_locked: boolean;
  updated_at: string;
}

export interface PropertyEntranceRecord {
  property_id: string;
  entrance_id: string;
  entrance_name: string;
  is_locked: boolean;
  updated_at: string;
}

export interface PropertyAccessGrant {
  property_id: string;
  guest_id: string;
  can_enter_when_locked: boolean;
  granted_at: string;
}

export interface PropertyAccessDecision {
  property_id: string;
  entrance_id: string | null;
  allowed: boolean;
  is_owner: boolean;
  property_locked: boolean;
  entrance_locked: boolean;
  reason: "owner" | "trusted_guest" | "property_locked" | "entrance_locked" | "no_permission";
}

/** Load the signed-in player's own properties and the security state they manage. */
export async function loadOwnedProperties(session: AkwantuoSession): Promise<PropertySecurityRecord[]> {
  return request<PropertySecurityRecord[]>(
    `/rest/v1/player_properties?owner_id=eq.${encodeURIComponent(session.user.id)}&select=property_id,owner_id,property_name,property_type,is_locked,updated_at&order=property_name`,
    { method: "GET" },
    session.access_token
  );
}

/** Load entrances for a property the current player owns or has been invited to. */
export async function loadPropertyEntrances(
  session: AkwantuoSession,
  propertyId: string
): Promise<PropertyEntranceRecord[]> {
  return request<PropertyEntranceRecord[]>(
    `/rest/v1/property_entrances?property_id=eq.${encodeURIComponent(propertyId)}&select=property_id,entrance_id,entrance_name,is_locked,updated_at&order=entrance_name`,
    { method: "GET" },
    session.access_token
  );
}

/** Lock or unlock the whole property. RLS restricts this column update to its owner. */
export async function setPropertyLocked(
  session: AkwantuoSession,
  propertyId: string,
  locked: boolean
): Promise<void> {
  await request<unknown>(
    `/rest/v1/player_properties?property_id=eq.${encodeURIComponent(propertyId)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ is_locked: locked })
    },
    session.access_token
  );
}

/** Independently lock or unlock one registered entrance. */
export async function setPropertyEntranceLocked(
  session: AkwantuoSession,
  propertyId: string,
  entranceId: string,
  locked: boolean
): Promise<void> {
  await request<unknown>(
    `/rest/v1/property_entrances?property_id=eq.${encodeURIComponent(propertyId)}&entrance_id=eq.${encodeURIComponent(entranceId)}`,
    {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ is_locked: locked })
    },
    session.access_token
  );
}

/** Load trusted-player grants for an owned property. */
export async function loadPropertyAccessGrants(
  session: AkwantuoSession,
  propertyId: string
): Promise<PropertyAccessGrant[]> {
  return request<PropertyAccessGrant[]>(
    `/rest/v1/property_access_grants?property_id=eq.${encodeURIComponent(propertyId)}&select=property_id,guest_id,can_enter_when_locked,granted_at&order=granted_at.desc`,
    { method: "GET" },
    session.access_token
  );
}

/** Grant a trusted player entry; the locked-house override is opt-in and defaults off. */
export async function grantPropertyAccess(
  session: AkwantuoSession,
  propertyId: string,
  guestId: string,
  canEnterWhenLocked = false
): Promise<void> {
  await request<unknown>("/rest/v1/property_access_grants", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      property_id: propertyId,
      guest_id: guestId,
      can_enter_when_locked: canEnterWhenLocked
    })
  }, session.access_token);
}

/** Revoke a trusted player's access immediately. */
export async function revokePropertyAccess(
  session: AkwantuoSession,
  propertyId: string,
  guestId: string
): Promise<void> {
  await request<unknown>(
    `/rest/v1/property_access_grants?property_id=eq.${encodeURIComponent(propertyId)}&guest_id=eq.${encodeURIComponent(guestId)}`,
    { method: "DELETE", headers: { Prefer: "return=minimal" } },
    session.access_token
  );
}

/** Server-side access decision used before the game opens any property entrance. */
export async function checkPropertyAccess(
  session: AkwantuoSession,
  propertyId: string,
  entranceId?: string
): Promise<PropertyAccessDecision> {
  return request<PropertyAccessDecision>("/rest/v1/rpc/akwantuo_check_property_access", {
    method: "POST",
    body: JSON.stringify({
      p_property_id: propertyId,
      p_entrance_id: entranceId ?? null
    })
  }, session.access_token);
}
