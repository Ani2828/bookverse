"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { BookOpenCheck, Brain, Layers3, Loader2, NotebookPen, Trash2 } from "lucide-react";
import type { BookRecord } from "@/types/library";
import type { ProcessedPdf } from "@/types/pdf";
import { LIMITS, type AiAction, type ContextChunk } from "@/lib/gemini/prompts";
import { processPdfFile } from "@/lib/pdf/pdfProcessor";

type StudyAction = Extract<AiAction, "notes" | "definitions" | "mcq" | "flashcards">;
type SavedStudySet = { id: string; bookId: string; title: string; page: number; endPage?: number; action: StudyAction; text: string; createdAt: number };
const STUDY_STORAGE_KEY = "bookverse:study-sets";
const STUDY_PAGE_RANGE = 20;

const actions: { id: StudyAction; label: string; detail: string; icon: typeof Brain }[] = [
  { id: "flashcards", label: "Flashcards", detail: "Recall key ideas", icon: Layers3 },
  { id: "mcq", label: "Quick quiz", detail: "Check understanding", icon: Brain },
  { id: "notes", label: "Revision notes", detail: "Review the main points", icon: NotebookPen },
  { id: "definitions", label: "Key terms", detail: "Learn important concepts", icon: BookOpenCheck },
];

type Flashcard = { front: string; back: string };
type Question = { prompt: string; options: { key: string; text: string }[]; answer: string; reason: string };

function parseFlashcards(text: string): Flashcard[] {
  return Array.from(text.matchAll(/FRONT:\s*([\s\S]*?)\s*BACK:\s*([\s\S]*?)(?=\s*FRONT:|$)/gi))
    .map((match) => ({ front: match[1].trim(), back: match[2].trim() }))
    .filter((card) => card.front && card.back);
}

function parseQuestions(text: string): Question[] {
  return text.split(/(?=^Question\s+\d+\s*[:.)])/gim).filter((part) => /^Question\s+\d+/i.test(part.trim())).map((part) => {
    const prompt = part.match(/^Question\s+\d+\s*[:.)]\s*([\s\S]*?)(?=^\s*A[).]\s*)/im)?.[1]?.trim() ?? "";
    const options = Array.from(part.matchAll(/^\s*([A-D])[).]\s*(.+)$/gim)).map((match) => ({ key: match[1].toUpperCase(), text: match[2].trim() }));
    const answer = part.match(/^\s*Answer:\s*([A-D])/im)?.[1]?.toUpperCase() ?? "";
    const reason = part.match(/^\s*Reason:\s*(.+)$/im)?.[1]?.trim() ?? "";
    return { prompt, options, answer, reason };
  }).filter((question) => question.prompt && question.options.length === 4 && question.answer);
}

function readStudySets(): SavedStudySet[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STUDY_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is SavedStudySet =>
      !!item && typeof item.id === "string" && typeof item.bookId === "string" &&
      typeof item.title === "string" && typeof item.page === "number" &&
      (item.endPage === undefined || typeof item.endPage === "number") &&
      actions.some((action) => action.id === item.action) && typeof item.text === "string" &&
      typeof item.createdAt === "number"
    ).slice(0, 12);
  } catch {
    return [];
  }
}

function createSavedStudySet(input: Omit<SavedStudySet, "id" | "createdAt">): SavedStudySet {
  return { ...input, id: crypto.randomUUID(), createdAt: Date.now() };
}

export function StudyWorkspace({ books, loadPdfFile, onOpenLibrary }: {
  books: BookRecord[];
  loadPdfFile: (id: string) => Promise<Blob | undefined>;
  onOpenLibrary: () => void;
}) {
  const initialBook = books.slice().sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))[0];
  const [bookId, setBookId] = useState(initialBook?.id ?? "");
  const [pageStart, setPageStart] = useState(initialBook?.lastPage ?? 1);
  const [pageEnd, setPageEnd] = useState(initialBook ? Math.min(initialBook.pageCount || initialBook.lastPage + STUDY_PAGE_RANGE - 1, initialBook.lastPage + STUDY_PAGE_RANGE - 1) : STUDY_PAGE_RANGE);
  const [result, setResult] = useState<SavedStudySet | null>(null);
  const [error, setError] = useState("");
  const [loadingAction, setLoadingAction] = useState<StudyAction | null>(null);
  const [revealed, setRevealed] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [savedSets, setSavedSets] = useState<SavedStudySet[]>(readStudySets);
  const pdfCache = useRef(new Map<string, ProcessedPdf>());
  const selectedBook = books.find((book) => book.id === bookId) ?? books[0] ?? null;
  const maxStudyPage = Math.min(selectedBook?.pageCount || pageStart + STUDY_PAGE_RANGE - 1, pageStart + STUDY_PAGE_RANGE - 1);
  const effectivePageEnd = Math.max(pageStart, Math.min(pageEnd, maxStudyPage));

  function changeStartPage(value: string) {
    const pageCount = selectedBook?.pageCount || Number.MAX_SAFE_INTEGER;
    const nextPage = Number(value);
    const nextStart = Math.max(1, Math.min(pageCount, Number.isFinite(nextPage) ? nextPage : 1));
    setPageStart(nextStart);
    setPageEnd(Math.min(selectedBook?.pageCount || nextStart + STUDY_PAGE_RANGE - 1, nextStart + STUDY_PAGE_RANGE - 1));
  }

  function changeEndPage(value: string) {
    const nextPage = Number(value);
    setPageEnd(Math.max(pageStart, Math.min(maxStudyPage, Number.isFinite(nextPage) ? nextPage : pageStart)));
  }

  async function generate(action: StudyAction) {
    if (!selectedBook) return;
    setLoadingAction(action);
    setError("");
    setResult(null);
    setRevealed(null);
    setAnswers({});

    try {
      let document = pdfCache.current.get(selectedBook.id);
      if (!document) {
        const blob = await loadPdfFile(selectedBook.id);
        if (!blob) throw new Error("This PDF is missing from local storage. Upload it again from My Library.");
        document = await processPdfFile(new File([blob], selectedBook.fileName, { type: "application/pdf" }));
        pdfCache.current.set(selectedBook.id, document);
      }

      const pageCount = document.metadata.pageCount || selectedBook.pageCount;
      const start = Math.max(1, Math.min(pageCount || pageStart, pageStart));
      const end = Math.max(start, Math.min(pageCount || start + STUDY_PAGE_RANGE - 1, start + STUDY_PAGE_RANGE - 1, pageEnd));
      const pages = document.pages.filter((page) => page.pageNumber >= start && page.pageNumber <= end && page.text.trim() && !page.needsOcr);
      if (!pages.length) throw new Error("No selectable text was found in those pages. Try a different page range or OCR the scanned pages first.");
      const chunks: ContextChunk[] = pages.slice(0, STUDY_PAGE_RANGE).map((page) => ({
        page: page.pageNumber,
        text: page.text.slice(0, LIMITS.chunk),
      } satisfies ContextChunk));

      const response = await fetch("/api/ai/study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, bookTitle: selectedBook.title, chunks }),
      });
      const data = await response.json().catch(() => ({})) as { answer?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "The study set could not be generated.");
      const saved = createSavedStudySet({
        bookId: selectedBook.id,
        title: selectedBook.title,
        page: start,
        endPage: end,
        action,
        text: data.answer ?? "",
      });
      setResult(saved);
      const nextSavedSets = [saved, ...savedSets].slice(0, 12);
      setSavedSets(nextSavedSets);
      try { window.localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(nextSavedSets)); } catch { /* keep the result usable if storage is full */ }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The study set could not be generated.");
    } finally {
      setLoadingAction(null);
    }
  }

  const flashcards = result?.action === "flashcards" ? parseFlashcards(result.text) : [];
  const questions = result?.action === "mcq" ? parseQuestions(result.text) : [];

  function removeSavedSet(id: string) {
    const next = savedSets.filter((set) => set.id !== id);
    setSavedSets(next);
    try { window.localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(next)); } catch { /* no-op */ }
  }

  return (
    <section className="bookverse-study-workspace mx-auto max-w-6xl" aria-label="Study workspace">
      <p className="text-sm text-[var(--workspace-muted)]">Learn from your library</p>
      <h1 className="mt-1 font-serif text-3xl font-bold">Study workspace</h1>
      <p className="mt-2 max-w-2xl text-sm text-[var(--workspace-muted)]">Create flashcards, a quick quiz, revision notes, or key terms from up to 20 pages of one of your books at a time.</p>

      {books.length === 0 ? (
        <div className="mt-7 rounded-2xl border border-dashed p-8 text-center" style={{ borderColor: "var(--workspace-border)" }}>
          <p className="font-serif text-lg">Add a book to start studying</p>
          <button type="button" onClick={onOpenLibrary} className="mt-4 rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-900">Open My Library</button>
        </div>
      ) : (
        <>
          <div className="mt-6 grid w-full min-w-0 grid-cols-1 gap-3 rounded-2xl p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_9rem_9rem]" style={{ backgroundColor: "var(--workspace-surface)" }}>
            <label className="grid min-w-0 gap-1.5 text-xs font-medium text-[var(--workspace-muted)]">
              Book
              <select value={selectedBook?.id ?? ""} onChange={(event) => { const book = books.find((item) => item.id === event.target.value); const nextStart = book?.lastPage ?? 1; setBookId(book?.id ?? ""); setPageStart(nextStart); setPageEnd(Math.min(book?.pageCount || nextStart + STUDY_PAGE_RANGE - 1, nextStart + STUDY_PAGE_RANGE - 1)); setResult(null); }} className="block w-full min-w-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-bg)] px-3 py-2.5 text-sm text-[var(--workspace-fg)]">
                {books.map((book) => <option key={book.id} value={book.id}>{book.title}</option>)}
              </select>
            </label>
            <label className="grid min-w-0 gap-1.5 text-xs font-medium text-[var(--workspace-muted)]">
              Start at page
              <input type="number" min={1} max={selectedBook?.pageCount || undefined} value={pageStart} onChange={(event) => changeStartPage(event.target.value)} className="w-full min-w-0 rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-bg)] px-3 py-2.5 text-sm text-[var(--workspace-fg)]" />
            </label>
            <label className="grid min-w-0 gap-1.5 text-xs font-medium text-[var(--workspace-muted)]">
              End page
              <input type="number" min={pageStart} max={maxStudyPage} value={effectivePageEnd} onChange={(event) => changeEndPage(event.target.value)} className="w-full min-w-0 rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-bg)] px-3 py-2.5 text-sm text-[var(--workspace-fg)]" />
            </label>
            <p className="text-xs text-[var(--workspace-muted)] sm:col-span-2 xl:col-span-3">Study context: pages {pageStart}–{effectivePageEnd} ({effectivePageEnd - pageStart + 1} pages, up to {STUDY_PAGE_RANGE}). The PDF stays on this device; generating a set sends extracted text from these pages to Google Gemini. Free-tier prompts may be used to improve Google products; avoid sensitive material. <Link className="underline underline-offset-2" href="/privacy">Privacy</Link></p>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {actions.map(({ id, label, detail, icon: Icon }) => (
              <button key={id} type="button" disabled={!!loadingAction} onClick={() => void generate(id)} className="bookverse-study-action flex min-h-24 items-center gap-3 rounded-2xl p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-wait disabled:opacity-60" style={{ backgroundColor: "var(--workspace-surface)", color: "var(--workspace-fg)" }}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-400/20 text-[var(--workspace-accent)]">{loadingAction === id ? <Loader2 size={19} className="animate-spin" /> : <Icon size={19} />}</span>
                <span><span className="block font-medium">{label}</span><span className="mt-0.5 block text-xs text-[var(--workspace-muted)]">{loadingAction === id ? "Preparing your pages…" : detail}</span></span>
              </button>
            ))}
          </div>

          {savedSets.length > 0 && (
            <section className="mt-6" aria-label="Saved study sets">
              <h2 className="font-serif text-lg font-semibold">Saved study sets</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {savedSets.slice(0, 6).map((set) => (
                  <div key={set.id} className="flex items-center gap-2 rounded-xl p-3 shadow-sm" style={{ backgroundColor: "var(--workspace-surface)" }}>
                    <button type="button" onClick={() => { setResult(set); setRevealed(null); setAnswers({}); }} className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-sm font-medium">{actions.find((action) => action.id === set.action)?.label} · {set.title}</span>
                      <span className="mt-1 block text-xs text-[var(--workspace-muted)]">{set.endPage && set.endPage > set.page ? `Pages ${set.page}–${set.endPage}` : `Page ${set.page}`} · {new Date(set.createdAt).toLocaleDateString()}</span>
                    </button>
                    <button type="button" onClick={() => removeSavedSet(set.id)} aria-label={`Delete saved ${actions.find((action) => action.id === set.action)?.label}`} className="rounded-lg p-2 text-[var(--workspace-muted)] hover:bg-red-500/10 hover:text-red-700"><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {error && <p role="alert" className="mt-5 rounded-xl bg-red-900/10 p-4 text-sm text-red-700">{error}</p>}
          {result && (
            <section className="mt-6 rounded-2xl p-5 shadow-sm" style={{ backgroundColor: "var(--workspace-surface)", color: "var(--workspace-fg)" }} aria-live="polite">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-serif text-xl font-semibold">{actions.find((item) => item.id === result.action)?.label}</h2>
                <p className="text-xs text-[var(--workspace-muted)]">{books.find((book) => book.id === result.bookId)?.title} · pages {result.page}–{result.endPage ?? result.page}</p>
              </div>

              {flashcards.length ? (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {flashcards.map((card, index) => (
                    <button key={`${index}-${card.front}`} type="button" onClick={() => setRevealed(revealed === index ? null : index)} className="min-h-36 rounded-xl border p-4 text-left transition hover:border-amber-400" style={{ borderColor: "var(--workspace-border)" }} aria-expanded={revealed === index}>
                      <span className="block text-xs font-semibold uppercase tracking-wider text-[var(--workspace-accent)]">{revealed === index ? "Answer" : `Card ${index + 1} · tap to reveal`}</span>
                      <span className="mt-3 block whitespace-pre-wrap">{revealed === index ? card.back : card.front}</span>
                    </button>
                  ))}
                </div>
              ) : questions.length ? (
                <div className="mt-4 space-y-4">
                  {questions.map((question, index) => (
                    <fieldset key={`${index}-${question.prompt}`} className="rounded-xl border p-4" style={{ borderColor: "var(--workspace-border)" }}>
                      <legend className="px-1 font-medium">{index + 1}. {question.prompt}</legend>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {question.options.map((option) => {
                          const chosen = answers[index] === option.key;
                          const checked = chosen && answers[index] === question.answer;
                          return <button key={option.key} type="button" onClick={() => setAnswers((current) => ({ ...current, [index]: option.key }))} className={`rounded-lg border px-3 py-2 text-left text-sm ${chosen ? checked ? "border-emerald-500 bg-emerald-500/10" : "border-rose-400 bg-rose-400/10" : "border-[var(--workspace-border)] hover:border-amber-400"}`} aria-pressed={chosen}>
                            <span className="mr-2 font-semibold">{option.key}.</span>{option.text}
                          </button>;
                        })}
                      </div>
                      {answers[index] && <p className="mt-3 text-sm text-[var(--workspace-muted)]">{answers[index] === question.answer ? "Correct. " : `The answer is ${question.answer}. `}{question.reason}</p>}
                    </fieldset>
                  ))}
                </div>
              ) : (
                <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed">{result.text}</p>
              )}
            </section>
          )}
        </>
      )}
    </section>
  );
}

