"use client";

import { useCallback, useEffect, useState } from "react";
import type { Annotation } from "@/types/library";
import { listAnnotations, newId, removeAnnotation, saveAnnotation } from "@/lib/library/db";

export type NewAnnotation = Omit<Annotation, "id" | "bookId" | "createdAt">;

/** Loads a book's annotations and autosaves every change to IndexedDB. */
export function useAnnotations(bookId: string | null) {
  const [items, setItems] = useState<Annotation[]>([]);

  useEffect(() => {
    let cancelled = false;
    if (!bookId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setItems([]);
      return;
    }
    listAnnotations(bookId)
      .then((a) => !cancelled && setItems(a))
      .catch(() => !cancelled && setItems([]));
    return () => {
      cancelled = true;
    };
  }, [bookId]);

  const add = useCallback(
    async (n: NewAnnotation) => {
      if (!bookId) return null;
      const a: Annotation = { ...n, id: newId(), bookId, createdAt: Date.now() };
      setItems((prev) => [...prev, a]); // optimistic; restored on reload if the save failed
      await saveAnnotation(a);
      return a;
    },
    [bookId],
  );

  const update = useCallback(async (id: string, patch: Partial<Annotation>) => {
    if (!bookId) return;
    const current = (await listAnnotations(bookId)).find((item) => item.id === id);
    if (!current) return;
    const next = { ...current, ...patch };
    setItems((prev) => prev.map((item) => item.id === id ? next : item));
    await saveAnnotation(next);
  }, [bookId]);

  const remove = useCallback(async (id: string) => {
    setItems((prev) => prev.filter((a) => a.id !== id));
    await removeAnnotation(id);
  }, []);

  return { items, add, update, remove };
}
