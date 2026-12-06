"use client";

import { useCallback, useRef, useState } from "react";
import type { AiAction, ContextChunk } from "@/lib/gemini/prompts";

export interface AskArgs {
  action: AiAction;
  bookTitle?: string;
  selectedText?: string;
  question?: string;
  chunks: ContextChunk[];
}

export function useAiCompanion(endpoint = "/api/ai/study") {
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const ask = useCallback(
    async (args: AskArgs) => {
      abort.current?.abort();
      const ctrl = new AbortController();
      abort.current = ctrl;
      setLoading(true);
      setError(null);
      setAnswer(null);
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(args),
          signal: ctrl.signal,
        });
        const data = (await res.json().catch(() => ({}))) as { answer?: string; error?: string };
        if (!res.ok) throw new Error(data.error || "Something went wrong.");
        setAnswer(data.answer ?? "");
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError(e instanceof Error ? e.message : "Something went wrong.");
      } finally {
        if (abort.current === ctrl) setLoading(false);
      }
    },
    [endpoint],
  );

  const reset = useCallback(() => {
    abort.current?.abort();
    setAnswer(null);
    setError(null);
    setLoading(false);
  }, []);

  return { answer, error, loading, ask, reset };
}
