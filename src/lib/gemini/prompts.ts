// Shared by the server route and the client UI. No secrets here.

export type AiAction =
  | "define" | "explain_simple" | "example" | "explain_deep" | "formula_steps"
  | "summarize" | "notes" | "definitions" | "mcq" | "flashcards" | "ask";

export const AI_ACTIONS: { id: AiAction; label: string; needsSelection: boolean }[] = [
  { id: "define", label: "Define", needsSelection: true },
  { id: "explain_simple", label: "Explain simply", needsSelection: true },
  { id: "example", label: "Give an example", needsSelection: true },
  { id: "explain_deep", label: "Explain in depth", needsSelection: true },
  { id: "formula_steps", label: "Formula step-by-step", needsSelection: true },
  { id: "summarize", label: "Summarize", needsSelection: false },
  { id: "notes", label: "Generate notes", needsSelection: false },
  { id: "definitions", label: "Key definitions", needsSelection: false },
  { id: "mcq", label: "MCQs", needsSelection: false },
  { id: "flashcards", label: "Flashcards", needsSelection: false },
];

export interface ContextChunk {
  page: number;
  text: string;
}

export interface AiRequest {
  action: AiAction;
  bookTitle?: string;
  selectedText?: string;
  question?: string;
  chunks: ContextChunk[];
}

// Allow a full 20-page Study range (up to 6,000 extracted characters per page).
export const LIMITS = { selected: 4000, question: 1000, chunk: 6000, chunks: 20, total: 120000 } as const;

export const SYSTEM_INSTRUCTION = `You are the reading companion inside BOOKVERSE, a study app for students.
Rules:
- Ground every answer in the BOOK CONTEXT provided. If the context does not contain what is needed, say so plainly instead of guessing.
- You may use general academic knowledge to clarify a concept, but label it "General knowledge (not from this book)".
- Never invent quotations. Quote only text that appears in the context, and keep quotes short.
- Only cite page numbers that appear in the context labels like [Page 12]. Never make up page references.
- Write for a student: clear, accurate, no filler. Use short paragraphs and simple lists. Plain text only, no markdown tables.`;

const TASKS: Record<AiAction, string> = {
  define: "Give the academic meaning of the SELECTED TEXT (a word or term) as used in this book, in 1-3 sentences. Then add one plain-language line.",
  explain_simple: "Explain the SELECTED TEXT in very simple language, as if to a first-year student. Keep it short.",
  example: "Give one or two practical, concrete examples that illustrate the SELECTED TEXT.",
  explain_deep: "Explain the SELECTED TEXT in depth: the idea, why it matters, how it connects to nearby concepts in the context, and common misunderstandings.",
  formula_steps: "The SELECTED TEXT contains a formula or calculation. Explain it step by step: what each symbol means, what each step does, and when it is used. If the text is not a formula, say so.",
  summarize: "Summarize the provided context clearly in 5-8 bullet points (use '-' bullets). Mention page numbers only where the context labels give them.",
  notes: "Write concise exam-oriented revision notes from the context: headings in CAPS, short '-' bullets, and a final 'Remember' line with the 3 most testable points.",
  definitions: "List the important definitions found in the context as 'Term: definition'. Include only terms actually defined or clearly explained there.",
  mcq: "Write 5 multiple-choice questions from the context. Follow this exact format for each: 'Question 1: ...' on one line, then four lines 'A) ...' through 'D) ...', then 'Answer: X' and 'Reason: ...'. Test understanding, not trivia. Use only facts from the context.",
  flashcards: "Create 8 concise study flashcards using only facts from the context. Follow this exact format for every card: 'FRONT: question or term' on one line, then 'BACK: concise answer' on the next line. Separate cards with one blank line. Do not add numbering, an introduction, or extra commentary.",
  ask: "Answer the STUDENT QUESTION using the context. If the context only partly answers it, say what is missing.",
};

export function buildPrompt(req: AiRequest): string {
  const context = req.chunks.map((c) => `[Page ${c.page}]\n${c.text}`).join("\n\n---\n\n");
  const parts = [
    `BOOK: ${req.bookTitle?.trim() || "Untitled"}`,
    `BOOK CONTEXT:\n${context || "(no text available — the page may be scanned or empty)"}`,
  ];
  if (req.selectedText?.trim()) parts.push(`SELECTED TEXT:\n"""${req.selectedText.trim()}"""`);
  if (req.action === "ask" && req.question?.trim()) parts.push(`STUDENT QUESTION:\n${req.question.trim()}`);
  parts.push(`TASK:\n${TASKS[req.action]}`);
  return parts.join("\n\n");
}

export function isAiAction(v: unknown): v is AiAction {
  return typeof v === "string" && (v === "ask" || AI_ACTIONS.some((a) => a.id === v));
}
