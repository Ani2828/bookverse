import { callSupabaseAuth, clearPkceVerifier, createPkcePair, isSameOriginJsonRequest, savePkceVerifier } from "@/lib/supabase/server-auth";

export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "This request could not be verified." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }
  const email = body && typeof body === "object" && typeof (body as Record<string, unknown>).email === "string"
    ? ((body as Record<string, string>).email.trim().slice(0, 320)) : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: "Enter the email address you used to sign up." }, { status: 400 });
  const callback = new URL("/auth/callback", request.url).toString();
  const { verifier, challenge } = createPkcePair();
  await savePkceVerifier(verifier);
  const result = await callSupabaseAuth(`resend?redirect_to=${encodeURIComponent(callback)}`, {
    body: { type: "signup", email, code_challenge: challenge, code_challenge_method: "s256" },
  });
  if (!result.ok) {
    await clearPkceVerifier();
    return Response.json({ error: result.message }, { status: result.status === 429 ? 429 : 400 });
  }
  return Response.json({ message: "If that account needs confirmation, a fresh link is on its way. Check your inbox and spam folder." });
}
