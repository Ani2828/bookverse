"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Bookmark, BookOpen, Brain, Clock3, Home, Library, Settings, UserRound } from "lucide-react";
import BookReader from "@/components/BookReader";
import { Bookshelf } from "@/components/bookshelf/Bookshelf";
import { StudyWorkspace } from "@/components/study/StudyWorkspace";
import { AccountWorkspace } from "@/components/account/AccountWorkspace";
import { ReaderSettingsPanel } from "@/components/reader/ReaderSettingsPanel";
import { useLibrary } from "@/hooks/useLibrary";
import { formatDuration } from "@/hooks/useReadingTimer";
import { useReaderSettings, workspaceThemeVars } from "@/hooks/useReaderSettings";
import * as db from "@/lib/library/db";
import { createSemanticChunks } from "@/lib/pdf/chunking";
import { processPdfFile } from "@/lib/pdf/pdfProcessor";
import type { Bookmark as BookmarkRecord, BookRecord } from "@/types/library";
import type { DocumentChunk, ProcessedPdf } from "@/types/pdf";

type Section = "Home" | "My Library" | "Study" | "Bookmarks" | "Account" | "Settings";
type SavedBookmark = BookmarkRecord & { title: string };
type OpenBook = { record: BookRecord; url: string; document: ProcessedPdf; chunks: DocumentChunk[] };

const sections: { name: Section; icon: typeof Home }[] = [
  { name: "Home", icon: Home },
  { name: "My Library", icon: Library },
  { name: "Study", icon: Brain },
  { name: "Bookmarks", icon: Bookmark },
  { name: "Account", icon: UserRound },
  { name: "Settings", icon: Settings },
];

export default function DashboardPage() {
  const lib = useLibrary();
  const { books, loadPdfFile, markOpened, updateBook } = lib;
  const { settings, update } = useReaderSettings();
  const [active, setActive] = useState<Section>("Home");
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([]);
  const [openBook, setOpenBook] = useState<OpenBook | null>(null);
  const [opening, setOpening] = useState("");
  const [error, setError] = useState("");
  const lastPage = useRef(1);

  useEffect(() => {
    if (!openBook?.url) return;
    return () => URL.revokeObjectURL(openBook.url);
  }, [openBook?.url]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all(books.map(async (book) =>
      (await db.listBookmarks(book.id)).map((bookmark) => ({ ...bookmark, title: book.title }))
    )).then((rows) => {
      if (!cancelled) setBookmarks(rows.flat().sort((a, b) => b.createdAt - a.createdAt));
    });
    return () => { cancelled = true; };
  }, [books]);

  const openStoredBook = useCallback(async (record: BookRecord, blob: Blob, page = record.lastPage) => {
    setOpening(record.title);
    setError("");
    lastPage.current = page;
    try {
      const file = new File([blob], record.fileName, { type: "application/pdf" });
      const document = await processPdfFile(file);
      const chunks = createSemanticChunks(
        document.pages.filter((item) => !item.needsOcr && item.text.trim()),
        record.id,
        { targetTokens: 600, minTokens: 150, maxTokens: 850, overlapTokens: 60 },
      );
      setOpenBook({ record: { ...record, lastPage: page }, url: URL.createObjectURL(blob), document, chunks });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open this PDF.");
    } finally {
      setOpening("");
    }
  }, []);

  const openSavedBook = useCallback(async (book: BookRecord, page = book.lastPage) => {
    const file = await loadPdfFile(book.id);
    if (!file) {
      setError("This PDF is missing from local storage. Please upload it again.");
      return;
    }
    await markOpened(book.id);
    await openStoredBook(book, file, page);
  }, [loadPdfFile, markOpened, openStoredBook]);

  const closeReader = useCallback(async () => {
    if (openBook) await updateBook(openBook.record.id, { lastPage: lastPage.current });
    setOpenBook(null);
  }, [updateBook, openBook]);

  const openBookId = openBook?.record.id;
  const saveReaderProgress = useCallback((page: number) => {
    lastPage.current = page;
    if (openBookId) void updateBook(openBookId, { lastPage: page });
  }, [updateBook, openBookId]);

  return (
    <div className="min-h-screen md:flex" data-bookverse-shell="dashboard" data-theme={settings.mode} style={workspaceThemeVars(settings)}>
      <aside className="bookverse-dashboard-sidebar border-b border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-5 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#6b4423] text-amber-50"><BookOpen size={21} /></div>
          <div><p className="font-serif text-xl font-bold">BOOKVERSE</p><p className="text-xs text-[var(--workspace-muted)]">Reading workspace</p></div>
        </div>
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--workspace-muted)]">Workspace</p>
        <nav aria-label="Dashboard sections" className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:flex md:flex-col">
          {sections.map(({ name, icon: Icon }) => (
            <button key={name} type="button" onClick={() => setActive(name)} aria-current={active === name ? "page" : undefined}
              className={`bookverse-dashboard-nav-item flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left transition ${active === name ? "bg-amber-400 font-semibold text-stone-900" : "text-[var(--workspace-muted)] hover:bg-black/5"}`}>
              <Icon size={18} /> {name}
              {name === "Bookmarks" && bookmarks.length > 0 && <span className="ml-auto rounded-full bg-[#6b4423] px-2 py-0.5 text-xs text-white">{bookmarks.length}</span>}
            </button>
          ))}
        </nav>
        <Link href="/library" className="mt-8 inline-block rounded-lg px-4 py-2 text-sm text-[var(--workspace-muted)] hover:bg-black/5">← Bookshelf</Link>
      </aside>

      <main className="bookverse-dashboard-main w-full min-w-0 max-w-full flex-1 overflow-x-clip p-4 sm:p-8">
        {active === "Home" && (
          <section className="bookverse-dashboard-home mx-auto max-w-6xl">
            <div className="bookverse-dashboard-welcome">
              <div className="bookverse-dashboard-welcome-copy">
                <p className="bookverse-dashboard-kicker"><span /> YOUR READING ROOM</p>
                <h1>Welcome back.<br /><em>Your next idea is waiting.</em></h1>
                <p className="bookverse-dashboard-intro">{lib.books.length ? "Settle back into a good book, or turn a page into something you will remember." : "Bring a book into your reading room and make space for your next great idea."}</p>
                <div className="bookverse-dashboard-welcome-actions">
                  <button type="button" onClick={() => setActive("My Library")} className="bookverse-dashboard-primary">Open your shelf <ArrowRight size={16} /></button>
                  <button type="button" onClick={() => setActive("Study")} className="bookverse-dashboard-secondary">Explore study tools</button>
                </div>
              </div>
              <div className="bookverse-dashboard-welcome-art" aria-hidden="true">
                <div className="bookverse-dashboard-book-orbit bookverse-dashboard-book-orbit-one" />
                <div className="bookverse-dashboard-book-orbit bookverse-dashboard-book-orbit-two" />
                <div className="bookverse-dashboard-book-stack">
                  <span className="bookverse-dashboard-book bookverse-dashboard-book-back"><small>BOOKVERSE FIELD NOTES</small><b>READ<br />WONDER<br />REPEAT.</b><i>VOL. 01</i></span>
                  <span className="bookverse-dashboard-book bookverse-dashboard-book-front"><small>YOUR READING ROOM</small><b>Make room<br />for the <em>aha.</em></b><i>PAGE BY PAGE</i></span>
                </div>
                <span className="bookverse-dashboard-art-caption">A quieter place to think.</span>
              </div>
            </div>

            <div className="bookverse-dashboard-stat-grid mt-6">
              <div className="bookverse-dashboard-stat" style={{ backgroundColor: "var(--workspace-surface)", color: "var(--workspace-fg)" }}><span className="bookverse-dashboard-stat-icon"><Library size={18} /></span><span className="bookverse-dashboard-stat-label">Books on your shelf</span><strong>{lib.books.length}</strong><small>{lib.books.length ? "Ready when you are" : "Your first chapter starts here"}</small></div>
              <div className="bookverse-dashboard-stat" style={{ backgroundColor: "var(--workspace-surface)", color: "var(--workspace-fg)" }}><span className="bookverse-dashboard-stat-icon"><Clock3 size={18} /></span><span className="bookverse-dashboard-stat-label">Time spent reading</span><strong>{formatDuration(lib.totalSeconds)}</strong><small>Every quiet minute counts</small></div>
              <div className="bookverse-dashboard-stat" style={{ backgroundColor: "var(--workspace-surface)", color: "var(--workspace-fg)" }}><span className="bookverse-dashboard-stat-icon"><Bookmark size={18} /></span><span className="bookverse-dashboard-stat-label">Pages you saved</span><strong>{bookmarks.length}</strong><small>Thoughts worth returning to</small></div>
            </div>

            <div className="bookverse-dashboard-reading-heading mt-9 flex items-center justify-between gap-3"><div><p className="bookverse-dashboard-kicker"><span /> PICK UP WHERE YOU LEFT OFF</p><h2>Back to your books</h2></div><button onClick={() => setActive("My Library")} className="bookverse-dashboard-text-link">See your library <ArrowRight size={15} /></button></div>
            {lib.recent.length ? <div className="bookverse-dashboard-recent mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {lib.recent.map((book) => <button key={book.id} type="button" onClick={() => void openSavedBook(book)} className="flex gap-4 rounded-2xl p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md" style={{ backgroundColor: "var(--workspace-surface)", color: "var(--workspace-fg)" }}>
                <Image src={book.coverDataUrl} alt="" width={80} height={112} unoptimized className="h-28 w-20 rounded-md object-cover shadow" />
                <span className="min-w-0 self-center"><span className="block line-clamp-2 font-medium">{book.title}</span><span className="mt-2 block text-sm text-[var(--workspace-muted)]">Page {book.lastPage} of {book.pageCount || "—"}</span><span className="mt-3 block text-xs font-medium text-[var(--workspace-accent)]">Resume book →</span></span>
              </button>)}
            </div> : <div className="bookverse-dashboard-empty-reading"><BookOpen size={20} /><span><b>Your reading history will appear here.</b><small>Upload a book and it will be waiting the next time you visit.</small></span><button type="button" onClick={() => setActive("My Library")}>Add a book <ArrowRight size={14} /></button></div>}
          </section>
        )}

        {active === "My Library" && <Bookshelf showDashboardLink={false} onOpenBook={(book, file) => { void openStoredBook(book, file); }} />}

        {active === "Study" && <StudyWorkspace books={lib.books} loadPdfFile={lib.loadPdfFile} onOpenLibrary={() => setActive("My Library")} />}

        {active === "Account" && <AccountWorkspace />}

        {active === "Bookmarks" && (
          <section className="bookverse-dashboard-subpage mx-auto max-w-5xl">
            <p className="bookverse-dashboard-kicker"><span /> YOUR READING MARKS</p>
            <h1 className="font-serif text-3xl font-bold">Bookmarks</h1>
            <p className="mt-1 text-sm text-[var(--workspace-muted)]">Saved pages from your books</p>
            {bookmarks.length ? <div className="mt-6 space-y-3">
              {bookmarks.map((mark) => {
                const book = lib.books.find((entry) => entry.id === mark.bookId);
                return <div key={mark.id} className="bookverse-dashboard-bookmark flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 shadow-sm" style={{ backgroundColor: "var(--workspace-surface)", color: "var(--workspace-fg)" }}>
                  <div><p className="font-medium">{mark.label || mark.title}</p><p className="mt-1 text-sm text-[var(--workspace-muted)]">{mark.title} · Page {mark.page}</p></div>
                  {book && <button type="button" onClick={() => void openSavedBook(book, mark.page)} className="rounded-full bg-amber-400 px-4 py-2 text-sm font-medium text-stone-900 hover:bg-amber-300">Open page</button>}
                </div>;
              })}
            </div> : <div className="bookverse-dashboard-empty-reading mt-6"><Bookmark size={20} /><span><b>No saved pages yet.</b><small>Bookmark a moment in the reader and it will be kept here.</small></span><button type="button" onClick={() => setActive("My Library")}>Browse books <ArrowRight size={14} /></button></div>}
          </section>
        )}

        {active === "Settings" && <section className="bookverse-dashboard-subpage mx-auto w-full max-w-6xl"><p className="bookverse-dashboard-kicker"><span /> MAKE IT YOURS</p><h1 className="mb-5 font-serif text-3xl font-bold">Settings</h1><ReaderSettingsPanel layout="page" settings={settings} onChange={update} /></section>}
        <footer className="mx-auto mt-12 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-[var(--workspace-border)] pt-4 text-xs text-[var(--workspace-muted)]">
          <span>BOOKVERSE · Your reading stays in your hands.</span>
          <nav aria-label="Legal" className="flex gap-4"><Link href="/privacy" className="underline-offset-2 hover:underline">Privacy</Link><Link href="/terms" className="underline-offset-2 hover:underline">Terms</Link></nav>
        </footer>
      </main>

      {error && <div role="alert" className="fixed bottom-4 left-1/2 z-[150] max-w-xl -translate-x-1/2 rounded-xl bg-red-950 px-4 py-3 text-sm text-white shadow-xl">{error}<button className="ml-4 underline" onClick={() => setError("")}>Dismiss</button></div>}
      {opening && <div className="fixed inset-0 z-[90] grid place-items-center bg-black/65 p-6 text-amber-50"><div className="rounded-2xl bg-stone-900 px-6 py-5 shadow-2xl">Preparing {opening}…</div></div>}
      {openBook && <BookReader name={openBook.record.title} url={openBook.url} document={openBook.document} chunks={openBook.chunks} bookId={openBook.record.id} initialPage={openBook.record.lastPage} onPageChange={saveReaderProgress} onClose={() => { void closeReader(); }} />}
    </div>
  );
}

