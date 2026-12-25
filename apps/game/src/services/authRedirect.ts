export const AKWANTUO_AUTH_REDIRECT_URL =
  "https://akwantuo-zeta.vercel.app/playcanvas.html";

export interface EmailConfirmationTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

/** Parse the implicit-flow session returned by Supabase after email confirmation. */
export function parseEmailConfirmationHash(hash: string): EmailConfirmationTokens | null {
  const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);
  const type = params.get("type");
  if (type !== "signup" && type !== "invite") return null;

  const error = params.get("error_description") || params.get("msg");
  if (error) throw new Error(error);

  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (!accessToken || !refreshToken) {
    throw new Error("This confirmation link is missing or has expired. Request a new confirmation email.");
  }

  const parsedExpiry = Number(params.get("expires_in") || 3600);
  return {
    accessToken,
    refreshToken,
    expiresIn: Number.isFinite(parsedExpiry) && parsedExpiry > 0 ? parsedExpiry : 3600
  };
}
