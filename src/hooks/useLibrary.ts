"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { BookRecord, Collection } from "@/types/library";
import * as db from "@/lib/library/db";
import { extractPdfMeta } from "@/lib/library/pdfMeta";

const LIBRARY_UPDATED = "bookverse:library-updated";

function notifyLibraryUpdated() {
  window.dispatchEvent(new Event(LIBRARY_UPDATED));
}

export function useLibrary() {
  const [books, setBooks] = useState<BookRecord[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [b, c, s] = await Promise.all([db.listBooks(), db.listCollections(), db.listAllSessions()]);
      setBooks(b);
      setCollections(c);
      setTotalSeconds(s.reduce((sum, x) => sum + x.seconds, 0));
      setError(null);
    } catch {
      setError("Could not open your library. Is private browsing blocking storage?");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial load from IndexedDB (external system) — setState happens after the async read.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const handleUpdate = () => { void refresh(); };
    window.addEventListener(LIBRARY_UPDATED, handleUpdate);
    return () => window.removeEventListener(LIBRARY_UPDATED, handleUpdate);
  }, [refresh]);

  const addPdf = useCallback(
    async (file: File, collectionId: string | null = null) => {
      if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
        throw new Error("Only PDF files can be added.");
      }
      const meta = await extractPdfMeta(file);
      const book: BookRecord = {
        id: db.newId(),
        title: meta.title,
        author: meta.author,
        fileName: file.name,
        fileSize: file.size,
        pageCount: meta.pageCount,
        addedAt: Date.now(),
        lastOpenedAt: null,
        favorite: false,
        collectionId,
        coverDataUrl: meta.coverDataUrl,
        lastPage: 1,
      };
      await db.saveFile(book.id, file);
      await db.saveBook(book);
      await refresh();
      notifyLibraryUpdated();
      return book;
    },
    [refresh],
  );

  const updateBook = useCallback(
    async (id: string, patch: Partial<BookRecord>) => {
      const current = await db.getBook(id);
      if (!current) return;
      await db.saveBook({ ...current, ...patch });
      await refresh();
      notifyLibraryUpdated();
    },
    [refresh],
  );

  const toggleFavorite = useCallback(
    async (id: string) => {
      const current = await db.getBook(id);
      if (current) await updateBook(id, { favorite: !current.favorite });
    },
    [updateBook],
  );

  const markOpened = useCallback((id: string) => updateBook(id, { lastOpenedAt: Date.now() }), [updateBook]);
  const saveProgress = useCallback((id: string, page: number) => updateBook(id, { lastPage: page }), [updateBook]);

  const removeBook = useCallback(
    async (id: string) => {
      await db.removeBook(id);
      await refresh();
      notifyLibraryUpdated();
    },
    [refresh],
  );

  const createCollection = useCallback(
    async (name: string) => {
      const clean = name.trim();
      if (!clean) return null;
      const c: Collection = { id: db.newId(), name: clean };
      await db.saveCollection(c);
      await refresh();
      notifyLibraryUpdated();
      return c;
    },
    [refresh],
  );

  const deleteCollection = useCallback(
    async (id: string) => {
      const affected = books.filter((b) => b.collectionId === id);
      await Promise.all(affected.map((b) => db.saveBook({ ...b, collectionId: null })));
      await db.removeCollection(id);
      await refresh();
      notifyLibraryUpdated();
    },
    [books, refresh],
  );

  /** Returns the stored PDF bytes so the existing reader can load them. */
  const loadPdfFile = useCallback((id: string) => db.getFile(id), []);

  const recent = useMemo(
    () =>
      books
        .filter((b) => b.lastOpenedAt)
        .sort((a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0))
        .slice(0, 6),
    [books],
  );

  return {
    books, collections, recent, totalSeconds, loading, error,
    addPdf, updateBook, toggleFavorite, markOpened, saveProgress, removeBook,
    createCollection, deleteCollection, loadPdfFile, refresh,
  };
}
