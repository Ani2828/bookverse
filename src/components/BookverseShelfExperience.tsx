"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { Bookshelf } from "@/components/bookshelf/Bookshelf";
import BookReader from "@/components/BookReader";
import { useLibrary } from "@/hooks/useLibrary";
import { createSemanticChunks } from "@/lib/pdf/chunking";
import { processPdfFile } from "@/lib/pdf/pdfProcessor";
import type { BookRecord } from "@/types/library";
import type { DocumentChunk, ProcessedPdf } from "@/types/pdf";

type OpenBook = {
  record: BookRecord;
  url: string;
  document: ProcessedPdf;
  chunks: DocumentChunk[];
};

export function BookverseShelfExperience() {
  const { updateBook } = useLibrary();
  const [openBook, setOpenBook] = useState<OpenBook | null>(null);
  const [openingTitle, setOpeningTitle] = useState("");
  const [error, setError] = useState("");
  const [shelfVersion, setShelfVersion] = useState(0);
  const lastPageRef = useRef(1);

  useEffect(() => {
    if (!openBook?.url) return;
    return () => URL.revokeObjectURL(openBook.url);
  }, [openBook?.url]);

  const openStoredBook = useCallback(async (record: BookRecord, blob: Blob) => {
    setOpeningTitle(record.title);
    setError("");
    lastPageRef.current = record.lastPage;
    try {
      const file = new File([blob], record.fileName, { type: "application/pdf" });
      const document = await processPdfFile(file);
      const verifiedPages = document.pages.filter(
        (page) => !page.needsOcr && page.text.trim().length > 0
      );
      const chunks = createSemanticChunks(verifiedPages, record.id, {
        targetTokens: 600,
        minTokens: 150,
        maxTokens: 850,
        overlapTokens: 60,
      });
      const url = URL.createObjectURL(blob);
      setOpenBook({ record, url, document, chunks });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this PDF.");
    } finally {
      setOpeningTitle("");
    }
  }, []);

  const saveProgress = useCallback((page: number) => {
    lastPageRef.current = page;
    if (openBook) void updateBook(openBook.record.id, { lastPage: page });
  }, [openBook, updateBook]);

  const closeReader = useCallback(async () => {
    if (openBook) await updateBook(openBook.record.id, { lastPage: lastPageRef.current });
    setOpenBook(null);
    setShelfVersion((version) => version + 1);
  }, [openBook, updateBook]);

  return (
    <>
      <Bookshelf
        key={shelfVersion}
        onOpenBook={(book, file) => { void openStoredBook(book, file); }}
      />

      {error && (
        <div className="fixed bottom-4 left-1/2 z-[150] flex max-w-xl -translate-x-1/2 items-center gap-3 rounded-xl bg-red-950 px-4 py-3 text-sm text-white shadow-xl" role="alert">
          <span>{error}</span>
          <button onClick={() => setError("")} aria-label="Dismiss error"><X size={16} /></button>
        </div>
      )}

      {openingTitle && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-6 text-amber-50">
          <div className="flex items-center gap-3 rounded-2xl bg-stone-900 px-6 py-5 shadow-2xl">
            <Loader2 className="animate-spin" size={20} />
            <span>Preparing {openingTitle}… scanned pages may take a moment.</span>
          </div>
        </div>
      )}

      {openBook && (
        <BookReader
          name={openBook.record.title}
          url={openBook.url}
          document={openBook.document}
          chunks={openBook.chunks}
          bookId={openBook.record.id}
          initialPage={openBook.record.lastPage}
          onPageChange={saveProgress}
          onClose={() => { void closeReader(); }}
        />
      )}
    </>
  );
}
