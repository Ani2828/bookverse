import { callSupabaseAuth, isSameOriginJsonRequest, type SupabaseSession } from "@/lib/supabase/server-auth";

export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "This request could not be verified." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return Response.json({ error: "Invalid phone sign-in request." }, { status: 400 }); }
  const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const phone = typeof input.phone === "string" ? input.phone.trim().slice(0, 32) : "";
  const token = typeof input.token === "string" ? input.token.trim().slice(0, 12) : "";
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) return Response.json({ error: "Enter your phone number with country code, for example +919876543210." }, { status: 400 });
  if (input.action === "send") {
    const result = await callSupabaseAuth("otp", { body: { phone, create_user: true } });
    if (!result.ok) return Response.json({ error: result.message }, { status: result.status === 429 ? 429 : 400 });
    return Response.json({ message: "A verification code was sent if phone sign-in is enabled." });
  }
  if (input.action !== "verify" || !/^\d{4,8}$/.test(token)) return Response.json({ error: "Enter the verification code from your text message." }, { status: 400 });
  const result = await callSupabaseAuth<SupabaseSession>("verify", { body: { phone, token, type: "sms" } });
  if (!result.ok || !result.data?.access_token || !result.data.refresh_token) return Response.json({ error: result.message }, { status: result.status === 429 ? 429 : 401 });
  return Response.json({ access_token: result.data.access_token, refresh_token: result.data.refresh_token, expires_in: result.data.expires_in, user: result.data.user });
}
