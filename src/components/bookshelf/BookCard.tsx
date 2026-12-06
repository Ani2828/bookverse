"use client";

import { PencilLine, Star, Trash2 } from "lucide-react";
import type { BookRecord } from "@/types/library";

interface Props {
  book: BookRecord;
  onOpen: (book: BookRecord) => void;
  onToggleFavorite: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (book: BookRecord) => void;
}

const formatSize = (bytes: number) =>
  bytes > 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export function BookCard({ book, onOpen, onToggleFavorite, onDelete, onEdit }: Props) {
  const progress = book.pageCount > 0 ? Math.min(100, Math.round((book.lastPage / book.pageCount) * 100)) : 0;

  return (
    <div className="bookverse-book-card group relative w-40 shrink-0">
      <button
        type="button"
        onClick={() => onOpen(book)}
        aria-label={`Open ${book.title}`}
        className="bookverse-book-trigger block w-full text-left outline-none"
      >
        <div className="bookverse-book-stage group-focus-visible:ring-2 group-focus-visible:ring-amber-300">
          <div className="bookverse-book-model">
            <div className="bookverse-book-pages" />
            <div className="bookverse-book-front">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={book.coverDataUrl} alt="" className="h-full w-full object-cover" draggable={false} />
              <div className="bookverse-book-spine" aria-hidden="true">
                <span>{book.title}</span>
              </div>
              <div className="bookverse-book-cover-light" />
            </div>
          </div>
        </div>
        <p className="mt-3 line-clamp-2 text-sm font-medium leading-snug text-[var(--workspace-fg)]">{book.title}</p>
        <p className="mt-0.5 text-xs text-[var(--workspace-muted)]">
          {book.pageCount > 0 ? `${book.pageCount} pages · ` : ""}
          {formatSize(book.fileSize)}
        </p>
        {book.lastOpenedAt && book.pageCount > 0 && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--workspace-border)]" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Reading progress">
            <div className="h-full bg-[var(--workspace-accent)]" style={{ width: `${progress}%` }} />
          </div>
        )}
      </button>

      <div className="absolute right-1 top-1 flex gap-1 opacity-100 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 md:opacity-0">
        <button
          type="button"
          onClick={() => onToggleFavorite(book.id)}
          aria-label={book.favorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={book.favorite}
          className="rounded-full bg-black/60 p-1.5 text-amber-300 hover:bg-black/80"
        >
          <Star size={14} fill={book.favorite ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          onClick={() => onEdit(book)}
          aria-label={`Edit details for ${book.title}`}
          className="rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80"
        >
          <PencilLine size={14} />
        </button>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`Remove "${book.title}" and its notes from your library?`)) onDelete(book.id);
          }}
          aria-label={`Delete ${book.title}`}
          className="rounded-full bg-black/60 p-1.5 text-red-300 hover:bg-black/80"
        >
          <Trash2 size={14} />
        </button>
      </div>
      {book.favorite && (
        <Star size={16} fill="currentColor" className="absolute left-1 top-1 text-amber-300 group-hover:hidden" aria-label="Favorite" />
      )}
    </div>
  );
}

