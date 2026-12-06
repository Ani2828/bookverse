import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";

const ACCESS_COOKIE = "bookverse-access";
const REFRESH_COOKIE = "bookverse-refresh";
const PKCE_COOKIE = "bookverse-pkce-verifier";

export type SupabaseUser = { id: string; email?: string | null };
export type SupabaseSession = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  user?: SupabaseUser;
};

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url: url.replace(/\/$/, ""), key } : null;
}

export async function callSupabaseAuth<T>(path: string, options: {
  method?: "GET" | "POST";
  body?: unknown;
  accessToken?: string;
} = {}): Promise<{ ok: boolean; status: number; data: T | null; message: string }> {
  const config = getSupabaseConfig();
  if (!config) return { ok: false, status: 503, data: null, message: "Account sign-in is not configured yet." };

  try {
    const response = await fetch(`${config.url}/auth/v1/${path}`, {
      method: options.method ?? "POST",
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${options.accessToken || config.key}`,
        ...(options.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      cache: "no-store",
    });
    const data = await response.json().catch(() => null) as (T & { msg?: string; message?: string; error_description?: string }) | null;
    return {
      ok: response.ok,
      status: response.status,
      data,
      message: data?.msg || data?.message || data?.error_description || "We couldn’t complete that account request. Please try again.",
    };
  } catch {
    return { ok: false, status: 502, data: null, message: "Could not reach the account service. Please try again." };
  }
}

export async function saveSupabaseSession(session: SupabaseSession) {
  if (!session.access_token || !session.refresh_token) return;
  const store = await cookies();
  const secure = process.env.NODE_ENV === "production";
  store.set(ACCESS_COOKIE, session.access_token, {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: Math.max(60, session.expires_in ?? 3600),
  });
  store.set(REFRESH_COOKIE, session.refresh_token, {
    httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60,
  });
}

export async function readSupabaseSessionCookies() {
  const store = await cookies();
  return {
    accessToken: store.get(ACCESS_COOKIE)?.value,
    refreshToken: store.get(REFRESH_COOKIE)?.value,
  };
}

export async function clearSupabaseSessionCookies() {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.delete(REFRESH_COOKIE);
}

export function createPkcePair() {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export async function savePkceVerifier(verifier: string) {
  const store = await cookies();
  store.set(PKCE_COOKIE, verifier, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 10 * 60,
  });
}

export async function readPkceVerifier() {
  const store = await cookies();
  return store.get(PKCE_COOKIE)?.value;
}

export async function clearPkceVerifier() {
  const store = await cookies();
  store.delete(PKCE_COOKIE);
}

export function isSameOriginJsonRequest(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host && request.headers.get("content-type")?.includes("application/json") === true;
  } catch {
    return false;
  }
}

export function accountUser(user?: SupabaseUser | null) {
  return user?.id ? { id: user.id, email: user.email ?? null } : null;
}
