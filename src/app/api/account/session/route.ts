import {
  accountUser,
  callSupabaseAuth,
  clearSupabaseSessionCookies,
  clearPkceVerifier,
  readPkceVerifier,
  getSupabaseConfig,
  isSameOriginJsonRequest,
  readSupabaseSessionCookies,
  saveSupabaseSession,
  type SupabaseSession,
  type SupabaseUser,
} from "@/lib/supabase/server-auth";

export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "This session request could not be verified." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid session request." }, { status: 400 }); }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const code = typeof input.code === "string" ? input.code.trim() : "";
  if (code) {
    if (code.length > 2048) return Response.json({ error: "This sign-in link is invalid. Request a fresh link and try again." }, { status: 400 });
    const verifier = await readPkceVerifier();
    if (!verifier) return Response.json({ error: "This sign-in link expired or was opened in a different browser. Request a fresh link and open it on this device." }, { status: 401 });
    const exchanged = await callSupabaseAuth<SupabaseSession>("token?grant_type=pkce", { body: { auth_code: code, code_verifier: verifier } });
    await clearPkceVerifier();
    if (!exchanged.ok || !exchanged.data?.access_token || !exchanged.data.refresh_token) {
      return Response.json({ error: exchanged.message || "This sign-in link expired. Request a fresh link and try again." }, { status: exchanged.status === 429 ? 429 : 401 });
    }
    await saveSupabaseSession(exchanged.data);
    return Response.json({ user: accountUser(exchanged.data.user), message: "You’re signed in. Your books remain stored on this device." });
  }
  const accessToken = typeof input.access_token === "string" ? input.access_token : "";
  const refreshToken = typeof input.refresh_token === "string" ? input.refresh_token : "";
  if (!accessToken || !refreshToken || accessToken.length > 8192 || refreshToken.length > 8192) {
    return Response.json({ error: "The sign-in response was incomplete. Please try again." }, { status: 400 });
  }
  const result = await callSupabaseAuth<SupabaseUser>("user", { method: "GET", accessToken });
  if (!result.ok || !result.data?.id) return Response.json({ error: "Could not verify your sign-in. Please try again." }, { status: 401 });
  await saveSupabaseSession({ access_token: accessToken, refresh_token: refreshToken, expires_in: Number(input.expires_in) || 3600 });
  return Response.json({ user: accountUser(result.data), message: "You’re signed in. Your books remain stored on this device." });
}

export async function GET() {
  if (!getSupabaseConfig()) return Response.json({ configured: false, user: null });
  const { accessToken, refreshToken } = await readSupabaseSessionCookies();
  if (!accessToken || !refreshToken) return Response.json({ configured: true, user: null });

  const current = await callSupabaseAuth<SupabaseUser>("user", { method: "GET", accessToken });
  if (current.ok && current.data?.id) return Response.json({ configured: true, user: accountUser(current.data) });

  const refreshed = await callSupabaseAuth<SupabaseSession>("token?grant_type=refresh_token", { body: { refresh_token: refreshToken } });
  if (!refreshed.ok || !refreshed.data?.access_token || !refreshed.data.refresh_token) {
    await clearSupabaseSessionCookies();
    return Response.json({ configured: true, user: null });
  }
  await saveSupabaseSession(refreshed.data);
  return Response.json({ configured: true, user: accountUser(refreshed.data.user) });
}
