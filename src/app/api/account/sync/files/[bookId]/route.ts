import { callSupabaseAuth, getSupabaseConfig, isSameOriginJsonRequest, readSupabaseSessionCookies, type SupabaseUser } from "@/lib/supabase/server-auth";

const BUCKET = "bookverse-files";
const MAX_FILE_BYTES = 100 * 1024 * 1024;

async function context(bookId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(bookId)) return null;
  const config = getSupabaseConfig();
  const { accessToken } = await readSupabaseSessionCookies();
  if (!config || !accessToken) return null;
  const result = await callSupabaseAuth<SupabaseUser>("user", { method: "GET", accessToken });
  if (!result.ok || !result.data?.id) return null;
  return { config, accessToken, userId: result.data.id, objectPath: `${result.data.id}/${bookId}.pdf` };
}

type RouteContext = { params: Promise<{ bookId: string }> };

export async function PUT(request: Request, { params }: RouteContext) {
  if (!isSameOriginJsonRequest(request) && request.headers.get("origin") !== new URL(request.url).origin) return Response.json({ error: "This file sync request could not be verified." }, { status: 403 });
  const { bookId } = await params;
  const auth = await context(bookId);
  if (!auth) return Response.json({ error: "Sign in and configure cloud sync before uploading PDFs." }, { status: 401 });
  const length = Number(request.headers.get("content-length") || 0);
  if (length > MAX_FILE_BYTES || request.headers.get("content-type")?.split(";")[0] !== "application/pdf") return Response.json({ error: "PDFs must be smaller than 100 MB." }, { status: 413 });
  try {
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_FILE_BYTES) return Response.json({ error: "PDFs must be smaller than 100 MB." }, { status: 413 });
    const response = await fetch(`${auth.config.url}/storage/v1/object/${BUCKET}/${auth.objectPath}`, {
      method: "POST",
      headers: { apikey: auth.config.key, Authorization: `Bearer ${auth.accessToken}`, "Content-Type": "application/pdf", "x-upsert": "true" },
      body: bytes,
      cache: "no-store",
    });
    if (!response.ok) return Response.json({ error: response.status === 404 ? "The private PDF storage bucket is missing. Apply the Supabase SQL in supabase/migrations." : "Could not upload this PDF to cloud storage." }, { status: response.status === 404 ? 503 : 502 });
    return Response.json({ uploaded: true });
  } catch {
    return Response.json({ error: "Could not reach cloud PDF storage." }, { status: 502 });
  }
}

export async function GET(_request: Request, { params }: RouteContext) {
  const { bookId } = await params;
  const auth = await context(bookId);
  if (!auth) return Response.json({ error: "Sign in and configure cloud sync before downloading PDFs." }, { status: 401 });
  try {
    const response = await fetch(`${auth.config.url}/storage/v1/object/authenticated/${BUCKET}/${auth.objectPath}`, {
      headers: { apikey: auth.config.key, Authorization: `Bearer ${auth.accessToken}` }, cache: "no-store",
    });
    if (!response.ok || !response.body) return Response.json({ error: "Could not download this PDF from cloud storage." }, { status: 502 });
    return new Response(response.body, { headers: { "Content-Type": "application/pdf", "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Could not reach cloud PDF storage." }, { status: 502 });
  }
}
