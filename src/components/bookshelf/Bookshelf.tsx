"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { BookOpen, Clock, FolderPlus, Library, Search, Settings2, Star, Upload, X } from "lucide-react";
import type { BookRecord } from "@/types/library";
import { useLibrary } from "@/hooks/useLibrary";
import { useReaderSettings, workspaceThemeVars } from "@/hooks/useReaderSettings";
import { ReaderSettingsPanel } from "@/components/reader/ReaderSettingsPanel";
import { formatDuration } from "@/hooks/useReadingTimer";
import { BookCard } from "./BookCard";

interface Props {
  /** Called when a book is opened. Use library.loadPdfFile(book.id) to get its bytes. */
  onOpenBook: (book: BookRecord, file: Blob) => void;
  showDashboardLink?: boolean;
}

export function Bookshelf({ onOpenBook, showDashboardLink = true }: Props) {
  const lib = useLibrary();
  const { settings, update } = useReaderSettings();
  const fileInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [collection, setCollection] = useState<string | "all" | "favorites">("all");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [newCollection, setNewCollection] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<BookRecord | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [savingDetails, setSavingDetails] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lib.books
      .filter((b) => (collection === "all" ? true : collection === "favorites" ? b.favorite : b.collectionId === collection))
      .filter((b) => !q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q))
      .sort((a, b) => b.addedAt - a.addedAt);
  }, [lib.books, query, collection]);

  const shelves = useMemo(() => {
    if (collection !== "all") {
      const name = collection === "favorites"
        ? "Favorites"
        : lib.collections.find((item) => item.id === collection)?.name ?? "My shelf";
      return [{ id: collection, name, books: visible }];
    }

    const knownCollections = new Set(lib.collections.map((item) => item.id));
    const grouped = lib.collections
      .map((item) => ({ id: item.id, name: item.name, books: visible.filter((book) => book.collectionId === item.id) }))
      .filter((shelf) => shelf.books.length > 0);
    const looseBooks = visible.filter((book) => !book.collectionId || !knownCollections.has(book.collectionId));
    if (looseBooks.length) grouped.unshift({ id: "my-shelf", name: "My reading shelf", books: looseBooks });
    return grouped;
  }, [collection, lib.collections, visible]);

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setMessage(null);
    const target = collection !== "all" && collection !== "favorites" ? collection : null;
    const failures: string[] = [];
    for (const f of Array.from(files)) {
      try {
        await lib.addPdf(f, target);
      } catch (e) {
        failures.push(e instanceof Error ? e.message : `Could not add ${f.name}`);
      }
    }
    if (failures.length) setMessage(failures.join(" "));
    setBusy(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  async function open(book: BookRecord) {
    const file = await lib.loadPdfFile(book.id);
    if (!file) {
      setMessage("The PDF file for this book is missing from storage. Please upload it again.");
      return;
    }
    await lib.markOpened(book.id);
    onOpenBook(book, file);
  }

  async function submitCollection() {
    if (newCollection) {
      const c = await lib.createCollection(newCollection);
      if (c) setCollection(c.id);
    }
    setNewCollection(null);
  }

  function startEditing(book: BookRecord) {
    setEditingBook(book);
    setEditTitle(book.title);
    setEditAuthor(book.author);
    setMessage(null);
  }

  async function saveBookDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = editTitle.trim();
    if (!editingBook || !title) {
      setMessage("A book title is required.");
      return;
    }
    setSavingDetails(true);
    try {
      await lib.updateBook(editingBook.id, { title, author: editAuthor.trim() });
      setEditingBook(null);
      setMessage("Book details updated.");
    } catch {
      setMessage("Could not update this book's details. Please try again.");
    } finally {
      setSavingDetails(false);
    }
  }

  const chip = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors ${
      active ? "bg-amber-400 text-stone-900" : "border border-[var(--workspace-border)] bg-[var(--workspace-surface)] text-[var(--workspace-fg)] hover:brightness-95"
    }`;

  return (
    <section className="bookverse-library-shell min-h-screen px-4 py-8 sm:px-8" aria-label="Your bookshelf" data-bookverse-shell="bookshelf" data-theme={settings.mode} style={workspaceThemeVars(settings)}>
      <header className="bookverse-library-header mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold tracking-wide">BOOKVERSE</h1>
          <p className="text-sm text-[var(--workspace-muted)]">Your books. Your notes. Your AI companion.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {showDashboardLink && <Link href="/dashboard" className="rounded-full border border-[var(--workspace-border)] bg-[var(--workspace-surface)] px-4 py-2 text-sm text-[var(--workspace-fg)] hover:brightness-95">Dashboard</Link>}
          <div className="relative">
            <button type="button" onClick={() => setSettingsOpen((open) => !open)} aria-expanded={settingsOpen} aria-label="Appearance and reader settings" className="inline-flex items-center gap-2 rounded-full border border-[var(--workspace-border)] bg-[var(--workspace-surface)] px-4 py-2 text-sm text-[var(--workspace-fg)] hover:brightness-95">
              <Settings2 size={16} /> Appearance
            </button>
            {settingsOpen && <div className="absolute right-0 top-full z-50 mt-2"><ReaderSettingsPanel settings={settings} onChange={update} /></div>}
          </div>
          <label className="relative">
            <span className="sr-only">Search your library</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--workspace-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title or author"
              className="w-56 rounded-full border border-[var(--workspace-border)] bg-[var(--workspace-surface)] py-2 pl-9 pr-3 text-sm text-[var(--workspace-fg)] outline-none ring-amber-300 placeholder:text-[var(--workspace-muted)] focus:ring-2"
            />
          </label>
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,.pdf"
            multiple
            hidden
            onChange={(e) => void handleFiles(e.target.files)}
          />
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-amber-300 disabled:opacity-60"
          >
            <Upload size={16} /> {busy ? "Adding…" : "Upload PDF"}
          </button>
        </div>
      </header>

      <div className="mx-auto mt-6 max-w-6xl">
        {(message || lib.error) && (
          <p role="alert" className="mb-4 rounded-md bg-red-900/50 px-4 py-2 text-sm text-red-100">
            {message ?? lib.error}
          </p>
        )}

        <div className="bookverse-library-stats mb-8 flex flex-wrap gap-6 text-sm text-[var(--workspace-muted)]">
          <span className="inline-flex items-center gap-2"><Library size={16} /> {lib.books.length} book{lib.books.length === 1 ? "" : "s"}</span>
          <span className="inline-flex items-center gap-2"><Clock size={16} /> {formatDuration(lib.totalSeconds)} read in total</span>
        </div>

        {lib.recent.length > 0 && !query && collection === "all" && (
          <div className="bookverse-continue-shelf mb-10">
            <h2 className="mb-4 inline-flex items-center gap-2 font-serif text-xl"><BookOpen size={18} /> Continue reading</h2>
            <div className="bookverse-shelf-row bookverse-shelf-row-scroll">
              {lib.recent.map((b) => (
                <BookCard key={b.id} book={b} onOpen={open} onToggleFavorite={lib.toggleFavorite} onDelete={lib.removeBook} onEdit={startEditing} />
              ))}
            </div>
          </div>
        )}

        <div className="bookverse-collection-tabs mb-6 flex flex-wrap items-center gap-2" role="tablist" aria-label="Collections">
          <button role="tab" aria-selected={collection === "all"} className={chip(collection === "all")} onClick={() => setCollection("all")}>All books</button>
          <button role="tab" aria-selected={collection === "favorites"} className={chip(collection === "favorites")} onClick={() => setCollection("favorites")}>
            <Star size={14} /> Favorites
          </button>
          {lib.collections.map((c) => (
            <span key={c.id} className="inline-flex items-center">
              <button role="tab" aria-selected={collection === c.id} className={chip(collection === c.id)} onClick={() => setCollection(c.id)}>{c.name}</button>
              {collection === c.id && (
                <button
                  type="button"
                  aria-label={`Delete collection ${c.name}`}
                  className="ml-1 rounded-full p-1 text-[var(--workspace-muted)] hover:bg-black/10"
                  onClick={() => {
                    if (window.confirm(`Delete collection "${c.name}"? Books stay in your library.`)) {
                      void lib.deleteCollection(c.id);
                      setCollection("all");
                    }
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </span>
          ))}
          {newCollection === null ? (
            <button type="button" className={chip(false)} onClick={() => setNewCollection("")}>
              <FolderPlus size={14} /> New collection
            </button>
          ) : (
            <input
              autoFocus
              value={newCollection}
              onChange={(e) => setNewCollection(e.target.value)}
              onBlur={() => void submitCollection()}
              onKeyDown={(e) => {
                if (e.key === "Enter") void submitCollection();
                if (e.key === "Escape") setNewCollection(null);
              }}
              placeholder="e.g. Semester 5"
              aria-label="New collection name"
              className="rounded-full bg-black/30 px-3 py-1.5 text-sm outline-none ring-amber-300 focus:ring-2"
            />
          )}
        </div>

        {lib.loading ? (
          <p className="py-16 text-center text-[var(--workspace-muted)]">Opening your library…</p>
        ) : visible.length === 0 ? (
          <div className="bookverse-empty-shelf">
            <span className="bookverse-empty-shelf-icon"><BookOpen size={25} /></span>
            <p className="font-serif text-xl">{lib.books.length === 0 ? "A little room for your first book" : collection !== "all" && collection !== "favorites" && !query ? "This shelf is ready for a book" : "No books match"}</p>
            <p className="mt-1 max-w-md text-sm text-[var(--workspace-muted)]">
              {lib.books.length === 0 ? "Upload a PDF and it will have a place on your shelf." : collection !== "all" && collection !== "favorites" && !query ? `Upload a PDF to add it to ${shelves[0]?.name ?? "this collection"}.` : "Try another title, author, or collection."}
            </p>
            {(lib.books.length === 0 || (collection !== "all" && collection !== "favorites" && !query)) && <button type="button" onClick={() => fileInput.current?.click()} className="mt-5 inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-amber-300"><Upload size={15} /> Add a book to this shelf</button>}
          </div>
        ) : (
          <div className="bookverse-shelf-stack">
            {shelves.map((shelf, index) => (
              <section key={shelf.id} className="bookverse-collection-shelf" aria-label={`${shelf.name} bookshelf`}>
                <header className="bookverse-collection-heading">
                  <span className="bookverse-collection-mark"><Library size={18} /></span>
                  <div><p className="bookverse-collection-kicker">COLLECTION SHELF · {String(index + 1).padStart(2, "0")}</p><h2>{shelf.name}</h2></div>
                  <span className="bookverse-collection-count">{shelf.books.length} {shelf.books.length === 1 ? "book" : "books"}</span>
                </header>
                <div className="bookverse-shelf-row">
                  {shelf.books.map((book) => <BookCard key={book.id} book={book} onOpen={open} onToggleFavorite={lib.toggleFavorite} onDelete={lib.removeBook} onEdit={startEditing} />)}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {showDashboardLink && <footer className="mx-auto mt-12 flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-[var(--workspace-border)] pt-4 text-xs text-[var(--workspace-muted)]">
        <span>BOOKVERSE · Your reading stays in your hands.</span>
        <nav aria-label="Legal" className="flex gap-4"><Link href="/privacy" className="underline-offset-2 hover:underline">Privacy</Link><Link href="/terms" className="underline-offset-2 hover:underline">Terms</Link></nav>
      </footer>}

      {editingBook && (
        <div className="fixed inset-0 z-[180] grid place-items-center bg-black/65 p-4">
          <form role="dialog" aria-modal="true" aria-labelledby="edit-book-title" onSubmit={(event) => void saveBookDetails(event)} className="w-full max-w-md rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-5 text-[var(--workspace-fg)] shadow-2xl sm:p-6">
            <h2 id="edit-book-title" className="font-serif text-xl font-semibold">Edit book details</h2>
            <p className="mt-1 text-sm text-[var(--workspace-muted)]">Change how this book appears in your library. The PDF file stays as it is.</p>
            <label className="mt-5 grid gap-1.5 text-sm font-medium">
              Title
              <input autoFocus required maxLength={200} value={editTitle} onChange={(event) => setEditTitle(event.target.value)} className="w-full rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-bg)] px-3 py-2.5 outline-none focus:ring-2 focus:ring-amber-400" />
            </label>
            <label className="mt-4 grid gap-1.5 text-sm font-medium">
              Author
              <input maxLength={120} value={editAuthor} onChange={(event) => setEditAuthor(event.target.value)} placeholder="Unknown author" className="w-full rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-bg)] px-3 py-2.5 outline-none focus:ring-2 focus:ring-amber-400" />
            </label>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setEditingBook(null)} disabled={savingDetails} className="rounded-full border border-[var(--workspace-border)] px-4 py-2 text-sm hover:brightness-95 disabled:opacity-60">Cancel</button>
              <button type="submit" disabled={savingDetails || !editTitle.trim()} className="rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-stone-900 hover:bg-amber-300 disabled:opacity-60">{savingDetails ? "Saving…" : "Save details"}</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

