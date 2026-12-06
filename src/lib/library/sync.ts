"use client";

import type { Annotation, BookRecord, Bookmark, Collection, ReadingSession } from "@/types/library";
import * as db from "@/lib/library/db";

const STUDY_STORAGE_KEY = "bookverse:study-sets";

type Snapshot = {
  version: 1;
  savedAt: number;
  books: BookRecord[];
  collections: Collection[];
  bookmarks: Bookmark[];
  annotations: Annotation[];
  sessions: ReadingSession[];
  studySets: { id: string; createdAt?: number; [key: string]: unknown }[];
  files: Record<string, number>;
};

function mergeById<T extends { id: string }>(remote: T[], local: T[]) {
  const merged = new Map(remote.map((item) => [item.id, item]));
  local.forEach((item) => merged.set(item.id, item));
  return [...merged.values()];
}

async function callJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store" });
  const data = await response.json().catch(() => ({})) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "Cloud sync could not be completed.");
  return data;
}

export async function syncLibrary() {
  // Refresh an expiring server-side session before any sync operation.
  const session = await callJson<{ user: { id: string } | null; error?: string }>("/api/account/session");
  if (!session.user) throw new Error("Sign in before syncing your library.");

  const remoteResult = await callJson<{ payload: Snapshot | null }>("/api/account/sync");
  const remote = remoteResult.payload;
  const [localBooks, localCollections, localBookmarks, localAnnotations, localSessions] = await Promise.all([
    db.listBooks(), db.listCollections(), db.listAllBookmarks(), db.listAllAnnotations(), db.listAllSessions(),
  ]);
  let localStudySets: Snapshot["studySets"] = [];
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STUDY_STORAGE_KEY) || "[]");
    if (Array.isArray(parsed)) localStudySets = parsed as Snapshot["studySets"];
  } catch { /* ignore damaged optional study history */ }

  const books = mergeById(remote?.books ?? [], localBooks);
  const collections = mergeById(remote?.collections ?? [], localCollections);
  const bookmarks = mergeById(remote?.bookmarks ?? [], localBookmarks);
  const annotations = mergeById(remote?.annotations ?? [], localAnnotations);
  const sessions = mergeById(remote?.sessions ?? [], localSessions);
  const studySets = mergeById(remote?.studySets ?? [], localStudySets).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 12);
  const files = { ...(remote?.files ?? {}) };

  for (const book of books) {
    const localFile = await db.getFile(book.id);
    if (localFile) {
      if (files[book.id] !== book.fileSize) {
        await callJson(`/api/account/sync/files/${book.id}`, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: localFile });
        files[book.id] = book.fileSize;
      }
    } else if (files[book.id] !== undefined) {
      const response = await fetch(`/api/account/sync/files/${book.id}`, { cache: "no-store" });
      if (!response.ok) throw new Error("A PDF could not be restored from cloud storage.");
      await db.saveFile(book.id, await response.blob());
    }
  }

  for (const book of books) await db.saveBook(book);
  for (const item of collections) await db.saveCollection(item);
  for (const item of bookmarks) await db.saveBookmark(item);
  for (const item of annotations) await db.saveAnnotation(item);
  for (const item of sessions) await db.saveSession(item);
  localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(studySets));

  const snapshot: Snapshot = { version: 1, savedAt: Date.now(), books, collections, bookmarks, annotations, sessions, studySets, files };
  await callJson("/api/account/sync", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(snapshot) });
  window.dispatchEvent(new Event("bookverse:library-updated"));
  return { books: books.length, files: Object.keys(files).length };
}
