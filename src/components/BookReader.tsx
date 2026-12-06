"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Sparkles,
  X,
  BookOpen,
  Highlighter,
  Copy,
  Settings2,
  Bookmark as BookmarkIcon,
} from "lucide-react";
import type { DocumentChunk, ProcessedPdf } from "@/types/pdf";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import type { AnnotationTool, Bookmark, HighlightColor, NormRect } from "@/types/library";
import { AnnotationLayer } from "@/components/annotations/AnnotationLayer";
import { PageTurnOverlay } from "@/components/reader/PageTurnOverlay";
import { AnnotationToolbar } from "@/components/annotations/AnnotationToolbar";
import { AiCompanionPanel } from "@/components/ai-assistant/AiCompanionPanel";
import { ReaderSettingsPanel } from "@/components/reader/ReaderSettingsPanel";
import { useAnnotations } from "@/hooks/useAnnotations";
import { useAmbientSound } from "@/hooks/useAmbientSound";
import { useReaderSettings, readerThemeVars } from "@/hooks/useReaderSettings";
import { formatDuration, useReadingTimer } from "@/hooks/useReadingTimer";
import { useSelectionMarker } from "@/hooks/useSelectionMarker";
import { annotationsToMarkdown, downloadTextFile } from "@/lib/annotations/export";
import { playPageFlip } from "@/lib/audio/sounds";
import { listBookmarks, newId, removeBookmark, saveBookmark } from "@/lib/library/db";

type Props = {
  name: string;
  url: string;
  document: ProcessedPdf;
  chunks: DocumentChunk[];
  bookId?: string;
  initialPage?: number;
  onPageChange?: (page: number) => void;
  onClose: () => void;
};

type TurningLeaf = {
  image: string;
  targetImage: string | null;
  destinationIndex: number;
  direction: "next" | "previous";
  page: number;
  left: number;
  top: number;
  width: number;
  height: number;
  imageLeft: number;
  imageTop: number;
  imageWidth: number;
  imageHeight: number;
};

export default function BookReader({
  name,
  url,
  document,
  chunks,
  bookId,
  initialPage,
  onPageChange,
  onClose,
}: Props) {
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const textLayerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pageFrameRef = useRef<HTMLDivElement>(null);
  const bookSpreadRef = useRef<HTMLDivElement>(null);
  // React state alone can't guard two clicks delivered before the next paint.
  const turnLockRef = useRef(false);
  const cornerDragRef = useRef<{ pointerId: number; x: number; y: number; nextPage: number } | null>(null);
  const suppressCornerClickRef = useRef(false);

  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageNumber, setPageNumber] = useState(() => Math.min(document.metadata.pageCount || 1, Math.max(1, initialPage ?? 1)));
  const [rendering, setRendering] = useState(true);
  const [pdfError, setPdfError] = useState("");
  const [selectedText, setSelectedText] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [annotationTool, setAnnotationTool] = useState<AnnotationTool>("select");
  const [highlightColor, setHighlightColor] = useState<HighlightColor>("yellow");
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [frameWidth, setFrameWidth] = useState(900);
  const [frameHeight, setFrameHeight] = useState(650);
  const [turningLeaf, setTurningLeaf] = useState<TurningLeaf | null>(null);
  const [selectionToolbar, setSelectionToolbar] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const { settings, update, prefersReducedMotion } = useReaderSettings();
  const annotations = useAnnotations(bookId ?? null);
  const readingSeconds = useReadingTimer(bookId ?? null);
  useAmbientSound(settings.ambient, settings.soundVolume);

  useEffect(() => {
    let cancelled = false;
    if (!bookId) return;
    void listBookmarks(bookId).then((items) => {
      if (!cancelled) setBookmarks(items);
    }).catch(() => {
      if (!cancelled) setBookmarks([]);
    });
    return () => { cancelled = true; };
  }, [bookId]);

  useEffect(() => {
    const previousOverflow = window.document.body.style.overflow;
    window.document.body.style.overflow = "hidden";
    return () => { window.document.body.style.overflow = previousOverflow; };
  }, []);

  const totalPages = document.metadata.pageCount;

  useSelectionMarker(
    annotationTool === "highlight" || annotationTool === "underline" || annotationTool === "strike",
    (mark) => {
      void annotations.add({
        page: mark.page,
        kind: annotationTool as "highlight" | "underline" | "strike",
        color: highlightColor,
        rects: mark.rects,
        text: mark.text,
      });
    }
  );

  // Measure the actual reader space so the PDF and its selectable text layer
  // use the same viewport size (prevents the offset/oversized selection issue).
  useEffect(() => {
    const element = pageFrameRef.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      const height = entries[0]?.contentRect.height;
      if (width) setFrameWidth(width);
      if (height) setFrameHeight(height);
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [panelOpen]);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | undefined;

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        // Load the same version-matched static worker used by the PDF importer.
        // Bundled worker URLs can be rewritten into an invalid module URL on Vercel.
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        loadingTask = pdfjs.getDocument({ url });
        const loaded = await loadingTask.promise;

        if (!cancelled) {
          setPdf(loaded);
          setPdfError("");
        }
      } catch (error) {
        if (!cancelled) {
          setPdfError(
            error instanceof Error ? error.message : "Could not open this PDF."
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      loadingTask?.destroy?.();
    };
  }, [url]);

  // Desktop shows a two-page spread; narrow screens show one page.
  const spreadMode = settings.layout === "double" && frameWidth >= 760;
  const visiblePageNumbers = useMemo(
    () => spreadMode
      ? [pageNumber, pageNumber + 1].filter((page) => page <= totalPages)
      : [pageNumber],
    [spreadMode, pageNumber, totalPages]
  );

  useEffect(() => {
    if (!pdf || !pageFrameRef.current) return;

    let cancelled = false;
    const renderTasks: RenderTask[] = [];
    const textLayerTasks: Array<{ cancel?: () => void }> = [];
    let renderedCanvases = 0;
    const expectedCanvases = visiblePageNumbers.length;

    setRendering(true);
    setPdfError("");

    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        const pageWidth = spreadMode
          ? Math.max(180, Math.min(520, (frameWidth - 54) / 2 - settings.pageMargin * 2))
          : Math.max(220, Math.min(900, frameWidth - 32 - settings.pageMargin * 2));
        const maxPageHeight = Math.max(220, frameHeight - 28 - settings.pageMargin * 2);

        await Promise.all(
          visiblePageNumbers.map(async (pageNo, index) => {
            const canvas = canvasRefs.current[index];
            const layer = textLayerRefs.current[index];
            if (!canvas || !layer || cancelled) return;

            const page = await pdf.getPage(pageNo);
            if (cancelled) return;

            const baseViewport = page.getViewport({ scale: 1 });
            const scale = Math.min(
              1.5,
              pageWidth / baseViewport.width,
              maxPageHeight / baseViewport.height
            );
            const viewport = page.getViewport({ scale });
            const outputScale = Math.min(window.devicePixelRatio || 1, 2);
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Canvas is unavailable.");

            canvas.width = Math.floor(viewport.width * outputScale);
            canvas.height = Math.floor(viewport.height * outputScale);
            canvas.style.width = `${viewport.width}px`;
            canvas.style.height = `${viewport.height}px`;
            context.setTransform(outputScale, 0, 0, outputScale, 0, 0);

            const renderTask = page.render({ canvas, canvasContext: context, viewport });
            renderTasks.push(renderTask);
            await renderTask.promise;
            if (cancelled) return;
            renderedCanvases += 1;
            // Let the curl finish as soon as the replacement page is painted.
            // PDF.js text layout may take longer and should not keep navigation locked.
            if (renderedCanvases === expectedCanvases) setRendering(false);

            layer.replaceChildren();
            layer.className = "textLayer pdf-text-layer";
            layer.style.width = `${viewport.width}px`;
            layer.style.height = `${viewport.height}px`;
            layer.style.setProperty("--scale-factor", String(viewport.scale));
            layer.style.setProperty("--total-scale-factor", String(viewport.scale));

            const textContent = await page.getTextContent();
            if (cancelled) return;

            const textLayerTask = new pdfjs.TextLayer({
              textContentSource: textContent,
              container: layer,
              viewport,
            });
            textLayerTasks.push(textLayerTask);
            await textLayerTask.render();
          })
        );
      } catch (error) {
        if (!cancelled) {
          setPdfError(
            error instanceof Error ? error.message : "Page rendering failed."
          );
        }
      } finally {
        if (!cancelled) setRendering(false);
      }
    })();

    return () => {
      cancelled = true;
      renderTasks.forEach((task) => task.cancel?.());
      textLayerTasks.forEach((task) => task.cancel?.());
    };
  }, [pdf, pageNumber, frameWidth, frameHeight, spreadMode, totalPages, visiblePageNumbers, settings.pageMargin]);

  useEffect(() => {
    if (!turningLeaf) {
      turnLockRef.current = false;
      return;
    }

    if (!rendering && turningLeaf.targetImage === null) {
      const destinationCanvas = canvasRefs.current[turningLeaf.destinationIndex];
      try {
        if (!destinationCanvas) throw new Error("Destination page canvas is unavailable");
        const targetImage = destinationCanvas.toDataURL("image/png");
        setTurningLeaf((current) => current ? { ...current, targetImage } : current);
      } catch {
        setTurningLeaf((current) => current ? { ...current, targetImage: "" } : current);
      }
      return;
    }

    if (turningLeaf.targetImage === null) {
      const timeout = window.setTimeout(() => {
        setTurningLeaf((current) => current ? { ...current, targetImage: "" } : current);
      }, 5000);
      return () => window.clearTimeout(timeout);
    }

    const timeout = window.setTimeout(
      () => {
        setTurningLeaf(null);
        turnLockRef.current = false;
        // A failed or stalled text-layer pass must not leave page navigation
        // disabled forever. Canvas rendering normally releases this earlier.
        if (rendering) setRendering(false);
      },
      turningLeaf.targetImage && !prefersReducedMotion ? 1100 : prefersReducedMotion ? 0 : 950
    );
    return () => window.clearTimeout(timeout);
  }, [rendering, turningLeaf, prefersReducedMotion]);

  useEffect(() => () => {
    turnLockRef.current = false;
  }, []);
  useEffect(() => {
    onPageChange?.(pageNumber);
  }, [pageNumber, onPageChange]);

  const pageChunks = useMemo(
    () => document.pages
      .filter((page) => Math.abs(page.pageNumber - pageNumber) <= 1 && page.text.trim())
      .map((page) => ({ page: page.pageNumber, text: page.text })),
    [document.pages, pageNumber]
  );
  const bookChunks = useMemo(
    () => {
      const pages = document.pages
        .filter((page) => page.text.trim())
        .map((page) => ({ page: page.pageNumber, text: page.text }));
      return pages.length ? pages : chunks.map((chunk) => ({ page: chunk.pageStart, text: chunk.text }));
    },
    [document.pages, chunks]
  );

  const captureSelection = useCallback(() => {
    const selection = window.getSelection();
    const text = selection?.toString().replace(/\s+/g, " ").trim() || "";

    if (!selection || selection.isCollapsed || !text) return;

    // Ignore selections outside the PDF text layer.
    const anchorNode = selection?.anchorNode;
    const selectionNode =
      anchorNode?.nodeType === Node.TEXT_NODE
        ? anchorNode.parentNode
        : anchorNode;
    const selectionIsInPdf = textLayerRefs.current.some(
      (layer) => !!layer && !!selectionNode && layer.contains(selectionNode)
    );
    if (!anchorNode || !selectionIsInPdf) return;

    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const toolbarWidth = 300;
    const x = Math.max(
      12,
      Math.min(
        window.innerWidth - toolbarWidth - 12,
        rect.left + rect.width / 2 - toolbarWidth / 2
      )
    );
    const y = Math.max(12, rect.top - 54);

    setSelectedText(text.slice(0, 8000));
    setSelectionToolbar({ x, y });
  }, []);

  function turnPage(next: number) {
    if (turnLockRef.current || rendering || turningLeaf || next < 1 || next > totalPages || next === pageNumber) return;
    turnLockRef.current = true;
    const direction = next > pageNumber ? "next" : "previous";
    if (settings.flipSound && !prefersReducedMotion) playPageFlip(settings.soundVolume);
    const outgoingIndex = spreadMode
      ? direction === "next" ? 1 : 0
      : 0;
    const canvas = canvasRefs.current[outgoingIndex];
    const sheet = canvas?.closest<HTMLElement>(".bookverse-page-sheet");
    const spread = bookSpreadRef.current;
    let capturedLeaf = false;
    if (canvas && sheet && spread) {
      try {
        const leafRect = sheet.getBoundingClientRect();
        const spreadRect = spread.getBoundingClientRect();
        const imageRect = canvas.getBoundingClientRect();
        setTurningLeaf({
          image: canvas.toDataURL("image/png"),
          targetImage: null,
          destinationIndex: spreadMode && next + 1 <= totalPages ? 1 : 0,
          direction,
          page: visiblePageNumbers[outgoingIndex],
          left: leafRect.left - spreadRect.left,
          top: leafRect.top - spreadRect.top,
          width: leafRect.width,
          height: leafRect.height,
          imageLeft: imageRect.left - leafRect.left,
          imageTop: imageRect.top - leafRect.top,
          imageWidth: imageRect.width,
          imageHeight: imageRect.height,
        });
        capturedLeaf = true;
      } catch {
        // Keep page navigation working if the browser cannot snapshot a canvas.
        setTurningLeaf(null);
      }
    }
    if (!capturedLeaf) turnLockRef.current = false;
    setRendering(true);
    setPageNumber(next);
    setSelectedText("");
    setSelectionToolbar(null);
    window.getSelection()?.removeAllRanges();
  }

  function explainSelection() {
    setPanelOpen(true);
    setSelectionToolbar(null);
  }

  function askAboutSelection() {
    setPanelOpen(true);
    setSelectionToolbar(null);
  }

  function highlightSelection() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return;

    const selectedRange = selection.getRangeAt(0);
    const additions: Array<{ page: number; rects: NormRect[] }> = [];
    visiblePageNumbers.forEach((pageNumber, index) => {
      const layer = textLayerRefs.current[index];
      if (!layer || !selectedRange.intersectsNode(layer)) return;
      const box = layer.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const rects = Array.from(selectedRange.getClientRects())
        .filter((rect) => rect.width > 1 && rect.height > 1 && rect.right > box.left && rect.left < box.right)
        .map((rect): NormRect => ({
          x: Math.max(0, Math.min(1, (rect.left - box.left) / box.width)),
          y: Math.max(0, Math.min(1, (rect.top - box.top) / box.height)),
          w: Math.max(0, Math.min(1, rect.width / box.width)),
          h: Math.max(0, Math.min(1, rect.height / box.height)),
        }));
      if (rects.length) additions.push({ page: pageNumber, rects });
    });

    if (additions.length) {
      if (bookId) {
        additions.forEach((item) => {
          void annotations.add({
            page: item.page,
            kind: "highlight",
            color: highlightColor,
            rects: item.rects,
            text: selectedText,
          });
        });
      } else if (typeof Highlight !== "undefined") {
        const css = window.CSS as unknown as { highlights?: { set: (key: string, value: Highlight) => void } };
        css.highlights?.set("bookverse-user-highlights", new Highlight(selectedRange.cloneRange()));
      }
    }
    setSelectionToolbar(null);
    selection.removeAllRanges();
  }

  function copySelection() {
    if (selectedText) void navigator.clipboard?.writeText(selectedText);
    setSelectionToolbar(null);
  }

  async function toggleBookmark() {
    if (!bookId) return;
    const current = bookmarks.find((item) => item.page === pageNumber);
    if (current) {
      setBookmarks((items) => items.filter((item) => item.id !== current.id));
      await removeBookmark(current.id);
    } else {
      const item: Bookmark = {
        id: newId(),
        bookId,
        page: pageNumber,
        label: `Page ${pageNumber}`,
        createdAt: Date.now(),
      };
      setBookmarks((items) => [...items, item].sort((a, b) => a.page - b.page));
      await saveBookmark(item);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[var(--desk)] pb-[env(safe-area-inset-bottom)] text-[var(--ink)]" style={readerThemeVars(settings)}>
      {!settings.focusMode && <header className="flex min-h-16 shrink-0 items-center justify-between border-b border-white/10 bg-[#30291f] px-4 pt-[env(safe-area-inset-top)] text-[#F7F1E7] md:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-white/10"
            aria-label="Back to bookshelf"
          >
            <ArrowLeft size={20} />
          </button>
          <BookOpen size={22} className="text-[#D5B77E]" />
          <div className="min-w-0">
            <p className="truncate font-serif text-lg">{name}</p>
            <p className="text-[11px] tracking-widest text-[#B7A994]">
              BOOKVERSE READING ROOM
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-[#C9BBA8] sm:inline">
            {spreadMode && pageNumber + 1 <= totalPages
                ? `Pages ${pageNumber}–${pageNumber + 1} of ${totalPages}`
                : `Page ${pageNumber} of ${totalPages}`}
          </span>
          <button
            onClick={() => setPanelOpen((value) => !value)}
            aria-expanded={panelOpen}
            aria-controls="bookverse-ai-companion"
            title={panelOpen ? "Hide the AI companion" : "Open the AI companion when you have a question"}
            className="flex items-center gap-2 rounded-lg bg-[#B28C56] px-3 py-2 text-sm text-white hover:bg-[#9E7845]"
          >
            <Sparkles size={16} /> AI companion
          </button>
          <button
            onClick={() => setSettingsOpen((value) => !value)}
            className="rounded-lg p-2 hover:bg-white/10"
            aria-label="Reader settings"
            aria-expanded={settingsOpen}
          >
            <Settings2 size={19} />
          </button>
          <button
            onClick={onClose}
            className="rounded-lg p-2 hover:bg-white/10"
            aria-label="Close reader"
          >
            <X size={20} />
          </button>
        </div>
      </header>}

      {settings.focusMode && (
        <button
          onClick={() => update({ focusMode: false })}
          className="fixed right-4 top-[calc(env(safe-area-inset-top)+1rem)] z-[125] rounded-full bg-black/70 px-3 py-2 text-xs text-white"
        >
          Exit focus mode
        </button>
      )}

      {settingsOpen && !settings.focusMode && (
        <div className="fixed right-4 top-20 z-[125]">
          <ReaderSettingsPanel settings={settings} onChange={update} />
        </div>
      )}

      {selectionToolbar && selectedText && (
        <div
          className="fixed z-[120] flex items-center gap-1 rounded-xl border border-white/10 bg-[#30291f] p-1.5 text-white shadow-2xl"
          style={{ left: selectionToolbar.x, top: selectionToolbar.y }}
          onMouseDown={(event) => event.preventDefault()}
          role="toolbar"
          aria-label="Selected text actions"
        >
          <button
            onClick={explainSelection}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium hover:bg-white/10"
          >
            <Sparkles size={14} className="text-[#E8C98E]" /> Explain
          </button>
          <button
            onClick={askAboutSelection}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs hover:bg-white/10"
          >
            <BookOpen size={14} /> Ask AI
          </button>
          <button
            onClick={highlightSelection}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs hover:bg-white/10"
          >
            <Highlighter size={14} /> Highlight
          </button>
          <button
            onClick={copySelection}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs hover:bg-white/10"
            aria-label="Copy selected text"
          >
            <Copy size={14} />
          </button>
        </div>
      )}

      <div
        className="relative flex min-h-0 flex-1"
        onMouseDown={(event) => {
          if (!(event.target as HTMLElement).closest('[role="toolbar"]')) {
            // Keep toolbar visible while selecting text; dismiss on an outside
            // click only when the click is not inside the PDF text layer.
            if (!(event.target as HTMLElement).closest(".pdf-text-layer")) {
              setSelectionToolbar(null);
            }
          }
        }}
      >
        <section className="relative flex min-w-0 flex-1 flex-col items-center overflow-hidden p-3 md:p-6" style={{ background: "radial-gradient(ellipse at center, #79664e 0%, #493b2d 55%, var(--desk) 100%)" }}>
          {!settings.focusMode && <div className="mb-3 flex shrink-0 items-center gap-2 text-xs tracking-[0.25em] text-[#E8DCCB]/70">
            <span>✦</span> OPEN BOOK <span>✦</span>
          </div>}

          <div
            ref={pageFrameRef}
            className="flex min-h-0 w-full flex-1 items-start justify-center overflow-auto px-1 pb-2"
          >
            <div ref={bookSpreadRef} className="relative flex shrink-0 items-stretch" style={{ perspective: "1800px" }}>
              {pdfError ? (
                <div className="max-w-xl rounded-xl bg-[#fffdf7] p-10 text-sm text-red-700">
                  {pdfError}
                </div>
              ) : !pdf ? (
                <div className="rounded-xl bg-[#fffdf7] p-10 text-[#77664e]">
                  <Loader2 className="mx-auto animate-spin" />
                  Opening your book…
                </div>
              ) : (
                <>
                  {/* The PDF page callback refs are assigned by React at commit time. */}
                  {/* eslint-disable-next-line react-hooks/refs */}
                  {visiblePageNumbers.map((pageNo, index) => (
                    <div
                      key={`${pageNo}-${spreadMode ? "spread" : "single"}`}
                      className={`bookverse-page-sheet bookverse-reader-page relative shrink-0 overflow-hidden border-y border-[#d8cbb5] bg-[var(--paper)] ${
                        index === 0 && spreadMode ? "rounded-l-[5px] border-l" : ""
                      } ${
                        index === visiblePageNumbers.length - 1 ? "rounded-r-[5px] border-r" : ""
                      }`}
                      style={{
                        backgroundColor: "var(--paper)",
                        padding: `${settings.pageMargin}px`,
                        boxShadow: index === 0 && spreadMode
                          ? "inset -12px 0 16px -16px rgba(55,37,20,.65), 0 22px 45px rgba(0,0,0,.38)"
                          : "inset 12px 0 16px -16px rgba(55,37,20,.35), 0 22px 45px rgba(0,0,0,.38)",
                        backgroundImage: "linear-gradient(90deg, rgba(110,82,48,.045), transparent 8%, transparent 92%, rgba(110,82,48,.035)), repeating-linear-gradient(0deg, rgba(120,96,62,.018) 0px, rgba(120,96,62,.018) 1px, transparent 1px, transparent 4px)",
                      }}
                      data-mode={settings.mode}
                    >
                      <div className="relative inline-block align-top" data-bv-page={pageNo} data-mode={settings.mode}>
                        <div className="bookverse-page-content relative">
                        <canvas
                          ref={(element) => { canvasRefs.current[index] = element; }}
                          className="block h-auto max-w-none select-none"
                          style={{ mixBlendMode: settings.mode === "day" ? "multiply" : "normal" }}
                        />
                        <div
                          ref={(element) => { textLayerRefs.current[index] = element; }}
                          className="textLayer pdf-text-layer absolute left-0 top-0 select-text"
                          onMouseUp={() => requestAnimationFrame(captureSelection)}
                          onTouchEnd={() => requestAnimationFrame(captureSelection)}
                          aria-label={`Selectable PDF text, page ${pageNo}`}
                        />
                        </div>
                        <AnnotationLayer
                          page={pageNo}
                          annotations={annotations.items}
                          tool={annotationTool}
                          onAdd={annotations.add}
                          onUpdate={annotations.update}
                          onRemove={annotations.remove}
                        />
                      </div>
                      {(() => {
                        const turns = spreadMode
                          ? [{ direction: index === 0 ? "previous" : "next", target: pageNumber + (index === 0 ? -2 : 2) }]
                          : [
                              { direction: "previous", target: pageNumber - 1 },
                              { direction: "next", target: pageNumber + 1 },
                            ];
                        return turns.map(({ direction, target }) => {
                          const isDisabled = target < 1 || target > totalPages;
                          return (
                            <button
                              key={direction}
                              type="button"
                              aria-label={direction === "next" ? "Turn to the next page" : "Turn to the previous page"}
                              title={direction === "next" ? "Drag or tap to turn forward" : "Drag or tap to turn back"}
                              disabled={isDisabled || rendering || !!turningLeaf}
                              className={`bookverse-page-corner ${direction === "previous" ? "bookverse-page-corner-previous" : ""}`}
                              onPointerDown={(event) => {
                                if (event.button !== 0 || isDisabled) return;
                                cornerDragRef.current = {
                                  pointerId: event.pointerId,
                                  x: event.clientX,
                                  y: event.clientY,
                                  nextPage: target,
                                };
                                event.currentTarget.setPointerCapture(event.pointerId);
                              }}
                              onPointerUp={(event) => {
                                const drag = cornerDragRef.current;
                                cornerDragRef.current = null;
                                if (!drag || drag.pointerId !== event.pointerId) return;
                                const deltaX = event.clientX - drag.x;
                                const completed = direction === "next" ? deltaX < -24 : deltaX > 24;
                                if (!completed) return;
                                event.preventDefault();
                                event.stopPropagation();
                                suppressCornerClickRef.current = true;
                                window.setTimeout(() => { suppressCornerClickRef.current = false; }, 0);
                                turnPage(drag.nextPage);
                              }}
                              onPointerCancel={() => { cornerDragRef.current = null; }}
                              onClick={() => {
                                if (suppressCornerClickRef.current) return;
                                turnPage(target);
                              }}
                            />
                          );
                        });
                      })()}
                      <div className="pointer-events-none absolute bottom-3 right-4 select-none font-serif text-[10px] text-[#9b8d78]/70">
                        {pageNo}
                      </div>
                    </div>
                  ))}
                  {spreadMode && visiblePageNumbers.length === 2 && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-5 -translate-x-1/2"
                      style={{
                        background: "linear-gradient(90deg, rgba(55,37,20,.20), rgba(255,255,255,.24) 42%, rgba(55,37,20,.16))",
                        filter: "blur(3px)",
                      }}
                    />
                  )}
                  {turningLeaf && !rendering && turningLeaf.targetImage && !prefersReducedMotion && (
                    <PageTurnOverlay
                      source={turningLeaf.image}
                      destination={turningLeaf.targetImage}
                      direction={turningLeaf.direction}
                      sourcePage={turningLeaf.page}
                      destinationPage={turningLeaf.direction === "next"
                        ? turningLeaf.page + (spreadMode ? 2 : 1)
                        : turningLeaf.page - 1}
                      width={turningLeaf.width}
                      height={turningLeaf.height}
                      left={turningLeaf.left}
                      top={turningLeaf.top}
                      imageLeft={turningLeaf.imageLeft}
                      imageTop={turningLeaf.imageTop}
                      imageWidth={turningLeaf.imageWidth}
                      imageHeight={turningLeaf.imageHeight}
                      mode={settings.mode}
                      brightness={settings.brightness}
                      onComplete={() => {
                        setTurningLeaf(null);
                        turnLockRef.current = false;
                      }}
                    />
                  )}
                  {turningLeaf && !turningLeaf.targetImage && (
                    <div
                      aria-hidden="true"
                      className={`bookverse-turning-leaf ${rendering ? "bookverse-turning-leaf-waiting" : prefersReducedMotion ? "bookverse-turning-leaf-static" : `bookverse-turning-leaf-${turningLeaf.direction}`}`}
                      style={{
                        left: turningLeaf.left,
                        top: turningLeaf.top,
                        width: turningLeaf.width,
                        height: turningLeaf.height,
                        backgroundColor: "var(--paper)",
                      }}
                    >
                      <div
                        className="bookverse-turning-leaf-front"
                        style={{
                          backgroundImage: `url(${turningLeaf.image})`,
                          backgroundSize: `${turningLeaf.imageWidth}px ${turningLeaf.imageHeight}px`,
                          backgroundPosition: `${turningLeaf.imageLeft}px ${turningLeaf.imageTop}px`,
                        }}
                      >
                        <span className="bookverse-turning-leaf-page-number">{turningLeaf.page}</span>
                      </div>
                      <div className="bookverse-turning-leaf-back" />
                    </div>
                  )}
                </>
              )}
              {rendering && pdf && (
                <div className="absolute right-3 top-3 z-20 rounded-full bg-white/90 px-3 py-1 text-xs text-[#766B5D] shadow">
                  Rendering pages…
                </div>
              )}
            </div>
          </div>

          {!settings.focusMode && <div className="mb-2 flex w-full shrink-0 justify-center overflow-x-auto py-1">
            <AnnotationToolbar
              tool={annotationTool}
              color={highlightColor}
              onTool={setAnnotationTool}
              onColor={setHighlightColor}
              onExport={() => downloadTextFile(`${name.replace(/[^a-z0-9-_]+/gi, "-")}-notes.md`, annotationsToMarkdown({ title: name, author: document.metadata.author }, annotations.items))}
            />
          </div>}

          <div className="mt-3 flex shrink-0 items-center gap-5 rounded-full border border-white/15 bg-black/20 px-5 py-2 text-[#F7F1E7]">
            {bookId && (
              <div className="relative">
                <button
                  onClick={() => void toggleBookmark()}
                  aria-label={bookmarks.some((bookmark) => bookmark.page === pageNumber) ? "Remove bookmark" : "Bookmark this page"}
                  aria-pressed={bookmarks.some((bookmark) => bookmark.page === pageNumber)}
                  className="rounded-full p-2 hover:bg-white/10"
                >
                  <BookmarkIcon size={18} fill={bookmarks.some((bookmark) => bookmark.page === pageNumber) ? "currentColor" : "none"} />
                </button>
                <button
                  onClick={() => setBookmarksOpen((open) => !open)}
                  aria-label="Show bookmarks"
                  className="absolute -right-1 -top-1 rounded-full bg-[#B28C56] px-1.5 text-[9px]"
                >
                  {bookmarks.length}
                </button>
                {bookmarksOpen && (
                  <div className="absolute bottom-12 left-0 z-30 max-h-56 w-44 overflow-y-auto rounded-xl bg-[#30291f] p-2 text-left shadow-xl">
                    {bookmarks.length ? bookmarks.map((bookmark) => (
                      <button
                        key={bookmark.id}
                        onClick={() => { turnPage(bookmark.page); setBookmarksOpen(false); }}
                        className="block w-full rounded-lg px-3 py-2 text-left text-xs hover:bg-white/10"
                      >
                        {bookmark.label}
                      </button>
                    )) : <p className="px-3 py-2 text-xs text-white/60">No bookmarks yet</p>}
                  </div>
                )}
              </div>
            )}
            <button
              disabled={pageNumber <= 1 || rendering || !!turningLeaf}
              onClick={() => turnPage(pageNumber - (spreadMode ? 2 : 1))}
              className="rounded-full p-2 hover:bg-white/10 disabled:opacity-30"
              aria-label="Previous page"
            >
              <ChevronLeft />
            </button>
            <span className="min-w-24 text-center text-sm">
              {spreadMode && pageNumber + 1 <= totalPages
                ? `${pageNumber}–${pageNumber + 1} / ${totalPages}`
                : `${pageNumber} / ${totalPages}`}
            </span>
            <button
              disabled={pageNumber + (spreadMode ? 2 : 1) > totalPages || rendering || !!turningLeaf}
              onClick={() => turnPage(pageNumber + (spreadMode ? 2 : 1))}
              className="rounded-full p-2 hover:bg-white/10 disabled:opacity-30"
              aria-label="Next page"
            >
              <ChevronRight />
            </button>
          </div>

          {bookId && !settings.focusMode && (
            <p className="mt-2 shrink-0 text-[11px] text-[#E8DCCB]/60">
              Reading time: {formatDuration(readingSeconds)}
            </p>
          )}

          {!settings.focusMode && <p className="mt-2 shrink-0 text-center text-[11px] text-[#E8DCCB]/60">
            Two-page reading on desktop · Single-page reading on smaller screens · Select text for BOOKVERSE AI
          </p>}
        </section>

        {panelOpen && !settings.focusMode && (
          <>
            <button
              type="button"
              className="absolute inset-0 z-30 bg-black/45 md:hidden"
              onClick={() => setPanelOpen(false)}
              aria-label="Close AI companion"
            />
            <aside id="bookverse-ai-companion" aria-label="BOOKVERSE AI companion" className="absolute inset-x-0 bottom-0 z-40 flex max-h-[78%] min-h-[58%] flex-col rounded-t-2xl border border-[#DED7C9] bg-[#F7F4ED] shadow-2xl md:relative md:inset-auto md:z-auto md:h-auto md:min-h-0 md:max-h-none md:w-[360px] md:max-w-md md:shrink-0 md:rounded-none md:border-l md:border-t-0 md:shadow-none">
            <div className="flex items-center justify-between border-b border-[#DED7C9] p-4">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-[#E9E1D3] p-2 text-[#8C7451]">
                  <Sparkles size={18} />
                </div>
                <div>
                  <p className="font-serif text-lg">BOOKVERSE AI</p>
                  <p className="text-[10px] tracking-widest text-[#968D7F]">
                    YOUR READING COMPANION
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPanelOpen(false)}
                className="rounded-lg p-2 hover:bg-[#E9E1D3]"
                aria-label="Hide AI panel"
              >
                <X size={17} />
              </button>
            </div>

            <div className="min-h-0 flex-1">
              <AiCompanionPanel
                bookTitle={name}
                currentPage={pageNumber}
                selectedText={selectedText}
                pageChunks={pageChunks}
                bookChunks={bookChunks}
                onSaveAsNote={(text) => {
                  void annotations.add({
                    page: pageNumber,
                    kind: "note",
                    color: "yellow",
                    point: { x: 0.04, y: 0.04 },
                    note: text.slice(0, 500),
                  });
                }}
              />
            </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
}

