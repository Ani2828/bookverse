import type { Annotation, BookRecord, Bookmark, Collection, ReadingSession } from "@/types/library";

// Durable, browser-side storage (IndexedDB). This is the local layer;
// Supabase sync can later mirror these same record shapes.

const DB_NAME = "bookverse";
const DB_VERSION = 1;

type StoreName = "books" | "files" | "collections" | "bookmarks" | "annotations" | "sessions";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        db.createObjectStore("books", { keyPath: "id" });
        db.createObjectStore("files"); // key = book id, value = Blob
        db.createObjectStore("collections", { keyPath: "id" });
        for (const name of ["bookmarks", "annotations", "sessions"] as const) {
          const s = db.createObjectStore(name, { keyPath: "id" });
          s.createIndex("bookId", "bookId", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error);
      };
    });
  }
  return dbPromise;
}

async function run<T>(
  store: StoreName,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function deleteByBook(store: "bookmarks" | "annotations" | "sessions", bookId: string) {
  const db = await openDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    const s = tx.objectStore(store);
    const req = s.index("bookId").getAllKeys(IDBKeyRange.only(bookId));
    req.onsuccess = () => {
      for (const key of req.result) s.delete(key);
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export const newId = () => crypto.randomUUID();

// ---- Books ----
export const listBooks = () => run<BookRecord[]>("books", "readonly", (s) => s.getAll());
export const saveBook = (b: BookRecord) => run("books", "readwrite", (s) => s.put(b));
export const getBook = (id: string) => run<BookRecord | undefined>("books", "readonly", (s) => s.get(id));
export const saveFile = (id: string, blob: Blob) => run("files", "readwrite", (s) => s.put(blob, id));
export const getFile = (id: string) => run<Blob | undefined>("files", "readonly", (s) => s.get(id));

export async function removeBook(id: string) {
  await run("books", "readwrite", (s) => s.delete(id));
  await run("files", "readwrite", (s) => s.delete(id));
  await Promise.all([
    deleteByBook("bookmarks", id),
    deleteByBook("annotations", id),
    deleteByBook("sessions", id),
  ]);
}

// ---- Collections ----
export const listCollections = () => run<Collection[]>("collections", "readonly", (s) => s.getAll());
export const saveCollection = (c: Collection) => run("collections", "readwrite", (s) => s.put(c));
export const removeCollection = (id: string) => run("collections", "readwrite", (s) => s.delete(id));

// ---- Bookmarks ----
export const listBookmarks = (bookId: string) =>
  run<Bookmark[]>("bookmarks", "readonly", (s) => s.index("bookId").getAll(IDBKeyRange.only(bookId)));
export const listAllBookmarks = () => run<Bookmark[]>("bookmarks", "readonly", (s) => s.getAll());
export const saveBookmark = (b: Bookmark) => run("bookmarks", "readwrite", (s) => s.put(b));
export const removeBookmark = (id: string) => run("bookmarks", "readwrite", (s) => s.delete(id));

// ---- Annotations ----
export const listAnnotations = (bookId: string) =>
  run<Annotation[]>("annotations", "readonly", (s) => s.index("bookId").getAll(IDBKeyRange.only(bookId)));
export const listAllAnnotations = () => run<Annotation[]>("annotations", "readonly", (s) => s.getAll());
export const saveAnnotation = (a: Annotation) => run("annotations", "readwrite", (s) => s.put(a));
export const removeAnnotation = (id: string) => run("annotations", "readwrite", (s) => s.delete(id));

// ---- Reading sessions ----
export const saveSession = (s: ReadingSession) => run("sessions", "readwrite", (st) => st.put(s));
export const listAllSessions = () => run<ReadingSession[]>("sessions", "readonly", (s) => s.getAll());
