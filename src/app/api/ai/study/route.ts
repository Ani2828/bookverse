import { GoogleGenAI } from "@google/genai";
import { LIMITS, SYSTEM_INSTRUCTION, buildPrompt, isAiAction, type AiRequest, type ContextChunk } from "@/lib/gemini/prompts";
import { isSameOriginJsonRequest } from "@/lib/supabase/server-auth";

// Server-only. The key is read from process.env and never sent to the browser.
export const maxDuration = 60;
const MAX_REQUEST_BYTES = 640_000;

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

function parse(body: unknown): AiRequest | string {
  if (!body || typeof body !== "object") return "Invalid request.";
  const b = body as Record<string, unknown>;
  if (!isAiAction(b.action)) return "Unknown action.";
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : undefined);

  const rawChunks = Array.isArray(b.chunks) ? b.chunks.slice(0, LIMITS.chunks) : [];
  const chunks: ContextChunk[] = [];
  let total = 0;
  for (const c of rawChunks) {
    if (!c || typeof c !== "object") continue;
    const { page, text } = c as Record<string, unknown>;
    if (typeof page !== "number" || !Number.isFinite(page) || typeof text !== "string") continue;
    const t = text.slice(0, LIMITS.chunk);
    if (total + t.length > LIMITS.total) break;
    total += t.length;
    chunks.push({ page: Math.trunc(page), text: t });
  }

  const req: AiRequest = {
    action: b.action,
    bookTitle: str(b.bookTitle, 200),
    selectedText: str(b.selectedText, LIMITS.selected),
    question: str(b.question, LIMITS.question),
    chunks,
  };
  if (req.action === "ask" && !req.question?.trim()) return "Please type a question.";
  if (["define", "explain_simple", "example", "explain_deep", "formula_steps"].includes(req.action) && !req.selectedText?.trim()) {
    return "Select some text first.";
  }
  if (req.chunks.length === 0 && !req.selectedText?.trim()) return "No book text to work with yet.";
  return req;
}

export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request)) return bad("This AI request could not be verified.", 403);
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return bad("The AI companion is not configured on the server.", 503);

  let body: unknown;
  try {
    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) return bad("This study request is too large. Select fewer pages and try again.", 413);
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_REQUEST_BYTES) return bad("This study request is too large. Select fewer pages and try again.", 413);
    body = JSON.parse(raw);
  } catch {
    return bad("Invalid JSON.");
  }
  const parsed = parse(body);
  if (typeof parsed === "string") return bad(parsed);

  try {
    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      contents: buildPrompt(parsed),
      config: { systemInstruction: SYSTEM_INSTRUCTION, temperature: 0.3, maxOutputTokens: 1800 },
    });
    const answer = res.text?.trim();
    if (!answer) return bad("The AI returned no answer. Try again.", 502);
    return Response.json({ answer });
  } catch (e) {
    console.error("[ai/study] Gemini request failed:", e instanceof Error ? e.message : e);
    return bad("The AI service had a problem. Please try again in a moment.", 502);
  }
}
