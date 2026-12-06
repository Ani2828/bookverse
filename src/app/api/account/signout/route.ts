import {
  callSupabaseAuth,
  clearSupabaseSessionCookies,
  isSameOriginJsonRequest,
  readSupabaseSessionCookies,
} from "@/lib/supabase/server-auth";

export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "This sign-out request could not be verified." }, { status: 403 });
  const { accessToken } = await readSupabaseSessionCookies();
  if (accessToken) await callSupabaseAuth("logout", { accessToken });
  await clearSupabaseSessionCookies();
  return Response.json({ message: "You’re signed out. Your books remain available on this device." });
}
