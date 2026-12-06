"use client";

import { useState } from "react";
import Link from "next/link";
import { Copy, Loader2, Send, Sparkles, StickyNote } from "lucide-react";
import { AI_ACTIONS, type AiAction, type ContextChunk } from "@/lib/gemini/prompts";
import { pickRelevantChunks } from "@/lib/gemini/retrieve";
import { useAiCompanion } from "@/hooks/useAiCompanion";

interface Props {
  bookTitle: string;
  currentPage: number;
  selectedText: string; // from your selection handler; "" if none
  /** Text of the page currently shown (+ neighbours if you like). */
  pageChunks: ContextChunk[];
  /** Optional: every extracted chunk of the book, enables whole-book questions. */
  bookChunks?: ContextChunk[];
  /** Optional: save an answer as a sticky note on the current page. */
  onSaveAsNote?: (text: string) => void;
}

export function AiCompanionPanel({ bookTitle, currentPage, selectedText, pageChunks, bookChunks, onSaveAsNote }: Props) {
  const { answer, error, loading, ask } = useAiCompanion();
  const [question, setQuestion] = useState("");
  const [copied, setCopied] = useState(false);

  function run(action: AiAction) {
    // Selected-text actions use the current page for context; study actions use the page too.
    void ask({ action, bookTitle, selectedText, chunks: pageChunks });
  }

  function submitQuestion(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    const chunks = bookChunks?.length ? pickRelevantChunks(bookChunks, `${q} ${selectedText}`, 6) : pageChunks;
    void ask({ action: "ask", bookTitle, question: q, selectedText, chunks });
  }

  async function copy() {
    if (!answer) return;
    try {
      await navigator.clipboard.writeText(answer);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <aside aria-label="AI reading companion" className="flex h-full w-full min-w-0 flex-col gap-3 bg-stone-900 p-4 text-sm text-amber-50">
      <h2 className="inline-flex items-center gap-2 font-serif text-lg"><Sparkles size={18} className="text-amber-300" /> Companion</h2>
      <p className="text-xs text-amber-200/60">Page {currentPage} · answers use this book&apos;s text</p>
      <p className="rounded-md border border-amber-200/15 bg-amber-100/5 p-2 text-[11px] leading-relaxed text-amber-100/70">AI requests send selected text and excerpts to Google Gemini. Free-tier prompts may be used to improve Google products; avoid sensitive material. <Link className="underline underline-offset-2" href="/privacy">Privacy</Link></p>

      {selectedText ? (
        <blockquote className="max-h-24 overflow-auto rounded-md border-l-4 border-amber-400 bg-white/5 p-2 text-xs italic">
          {selectedText.length > 300 ? `${selectedText.slice(0, 300)}…` : selectedText}
        </blockquote>
      ) : (
        <p className="rounded-md bg-white/5 p-2 text-xs text-amber-200/70">Select a word, sentence or formula in the book to use the first five actions.</p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {AI_ACTIONS.map((a) => (
          <button
            key={a.id}
            type="button"
            disabled={loading || (a.needsSelection && !selectedText)}
            onClick={() => run(a.id)}
            className="rounded-full bg-white/10 px-3 py-1.5 text-xs hover:bg-amber-400 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white/10 disabled:hover:text-inherit"
          >
            {a.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-md bg-black/30 p-3" aria-live="polite" aria-busy={loading}>
        {loading && <p className="inline-flex items-center gap-2 text-amber-200/70"><Loader2 size={16} className="animate-spin" /> Thinking…</p>}
        {error && <p role="alert" className="text-red-300">{error}</p>}
        {answer && <p className="whitespace-pre-wrap leading-relaxed">{answer}</p>}
        {!loading && !error && !answer && <p className="text-amber-200/50">Your answer will appear here.</p>}
      </div>

      {answer && (
        <div className="flex gap-2">
          <button type="button" onClick={() => void copy()} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20">
            <Copy size={14} /> {copied ? "Copied" : "Copy"}
          </button>
          {onSaveAsNote && (
            <button type="button" onClick={() => onSaveAsNote(answer)} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs hover:bg-white/20">
              <StickyNote size={14} /> Save as note
            </button>
          )}
        </div>
      )}

      <form onSubmit={submitQuestion} className="flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={bookChunks?.length ? "Ask about the whole book…" : "Ask about this page…"}
          aria-label="Ask a question"
          maxLength={1000}
          className="min-w-0 flex-1 rounded-full bg-black/40 px-3 py-2 outline-none ring-amber-300 focus:ring-2"
        />
        <button type="submit" disabled={loading || !question.trim()} aria-label="Send question" className="rounded-full bg-amber-400 p-2 text-stone-900 disabled:opacity-50">
          <Send size={16} />
        </button>
      </form>
    </aside>
  );
}
