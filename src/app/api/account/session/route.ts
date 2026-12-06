import {
  accountUser,
  callSupabaseAuth,
  clearSupabaseSessionCookies,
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
