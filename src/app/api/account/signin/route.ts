import { accountUser, callSupabaseAuth, isSameOriginJsonRequest, saveSupabaseSession, type SupabaseSession } from "@/lib/supabase/server-auth";

export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "This sign-in request could not be verified." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid sign-in request." }, { status: 400 }); }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const email = typeof input.email === "string" ? input.email.trim().slice(0, 320) : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length > 128) {
    return Response.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const result = await callSupabaseAuth<SupabaseSession>("token?grant_type=password", { body: { email, password } });
  if (!result.ok || !result.data?.access_token || !result.data.refresh_token) {
    return Response.json({ error: result.message }, { status: result.status === 503 ? 503 : result.status === 429 ? 429 : 401 });
  }
  await saveSupabaseSession(result.data);
  return Response.json({ user: accountUser(result.data.user), message: "You’re signed in. Your books remain stored on this device." });
}
