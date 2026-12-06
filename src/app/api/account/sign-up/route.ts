import { accountUser, callSupabaseAuth, clearPkceVerifier, createPkcePair, isSameOriginJsonRequest, savePkceVerifier, saveSupabaseSession, type SupabaseSession } from "@/lib/supabase/server-auth";

export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "This sign-up request could not be verified." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid sign-up request." }, { status: 400 }); }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const email = typeof input.email === "string" ? input.email.trim().slice(0, 320) : "";
  const password = typeof input.password === "string" ? input.password : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
    return Response.json({ error: "Enter a valid email and a password between 8 and 128 characters." }, { status: 400 });
  }

  const callback = new URL("/auth/callback", request.url).toString();
  const { verifier, challenge } = createPkcePair();
  await savePkceVerifier(verifier);
  const result = await callSupabaseAuth<SupabaseSession>(`signup?redirect_to=${encodeURIComponent(callback)}`, {
    body: { email, password, code_challenge: challenge, code_challenge_method: "s256" },
  });
  if (!result.ok || !result.data) {
    await clearPkceVerifier();
    return Response.json({ error: result.message }, { status: result.status === 503 ? 503 : result.status === 429 ? 429 : 400 });
  }
  if (result.data.access_token && result.data.refresh_token) {
    await saveSupabaseSession(result.data);
    await clearPkceVerifier();
  }
  return Response.json({
    user: result.data.access_token ? accountUser(result.data.user) : null,
    message: result.data.access_token
      ? "Your account is ready. Your books still stay on this device."
      : "Check your email for a confirmation link. Then sign in here whenever you want.",
  });
}
