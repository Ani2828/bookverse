import { getSupabaseConfig, isSameOriginJsonRequest, readSupabaseSessionCookies, callSupabaseAuth, type SupabaseUser } from "@/lib/supabase/server-auth";

const TABLE = "bookverse_sync";
const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024;

async function authenticated() {
  const config = getSupabaseConfig();
  if (!config) return { config: null, token: null, user: null, status: 503 };
  const { accessToken } = await readSupabaseSessionCookies();
  if (!accessToken) return { config, token: null, user: null, status: 401 };
  const result = await callSupabaseAuth<SupabaseUser>("user", { method: "GET", accessToken });
  if (!result.ok || !result.data?.id) return { config, token: null, user: null, status: 401 };
  return { config, token: accessToken, user: result.data, status: 200 };
}

export async function GET() {
  const auth = await authenticated();
  if (!auth.config || !auth.token || !auth.user) return Response.json({ error: auth.status === 503 ? "Cloud sync needs Supabase configuration." : "Sign in before syncing your library." }, { status: auth.status });
  try {
    const query = new URLSearchParams({ select: "payload", user_id: `eq.${auth.user.id}`, limit: "1" });
    const response = await fetch(`${auth.config.url}/rest/v1/${TABLE}?${query}`, {
      headers: { apikey: auth.config.key, Authorization: `Bearer ${auth.token}` }, cache: "no-store",
    });
    if (!response.ok) return Response.json({ error: response.status === 404 ? "Cloud sync database is not set up yet. Apply the Supabase SQL in supabase/migrations." : "Could not read your cloud library." }, { status: response.status === 404 ? 503 : 502 });
    const rows = await response.json() as { payload?: unknown }[];
    return Response.json({ payload: rows[0]?.payload ?? null });
  } catch {
    return Response.json({ error: "Could not reach the cloud library." }, { status: 502 });
  }
}

export async function PUT(request: Request) {
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "This sync request could not be verified." }, { status: 403 });
  const auth = await authenticated();
  if (!auth.config || !auth.token || !auth.user) return Response.json({ error: auth.status === 503 ? "Cloud sync needs Supabase configuration." : "Sign in before syncing your library." }, { status: auth.status });
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_PAYLOAD_BYTES) return Response.json({ error: "This library snapshot is too large to sync in one request." }, { status: 413 });
  let payload: unknown;
  try { payload = await request.json(); } catch { return Response.json({ error: "The library snapshot was not valid JSON." }, { status: 400 }); }
  if (!payload || typeof payload !== "object" || JSON.stringify(payload).length > MAX_PAYLOAD_BYTES) return Response.json({ error: "The library snapshot is too large or invalid." }, { status: 413 });
  try {
    const response = await fetch(`${auth.config.url}/rest/v1/${TABLE}?on_conflict=user_id`, {
      method: "POST",
      headers: {
        apikey: auth.config.key, Authorization: `Bearer ${auth.token}`, "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({ user_id: auth.user.id, payload, updated_at: new Date().toISOString() }), cache: "no-store",
    });
    if (!response.ok) return Response.json({ error: response.status === 404 ? "Cloud sync database is not set up yet. Apply the Supabase SQL in supabase/migrations." : "Could not save your cloud library." }, { status: response.status === 404 ? 503 : 502 });
    return Response.json({ saved: true });
  } catch {
    return Response.json({ error: "Could not reach the cloud library." }, { status: 502 });
  }
}
