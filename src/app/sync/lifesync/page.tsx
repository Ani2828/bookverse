"use client";

import { useEffect, useState } from "react";
import { useLibrary } from "@/hooks/useLibrary";

export default function LifeSyncBridgePage() {
  const { books, loading, error } = useLibrary();
  const [targetOrigin, setTargetOrigin] = useState("");
  const [shared, setShared] = useState(false);

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get("origin") || "";
    let origin = "";
    try {
      const url = new URL(raw);
      if (url.protocol === "http:" || url.protocol === "https:") origin = url.origin;
    } catch {
      origin = "";
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTargetOrigin(origin);
  }, []);

  function shareBooks() {
    if (!targetOrigin || !window.opener || loading) return;
    const snapshot = books.map((book) => ({
      id: book.id,
      title: book.title,
      author: book.author,
      pageCount: book.pageCount,
      lastPage: book.lastPage,
      lastOpenedAt: book.lastOpenedAt,
      addedAt: book.addedAt,
    }));
    window.opener.postMessage({ type: "lifesync:bookverse-books", books: snapshot }, targetOrigin);
    setShared(true);
    window.setTimeout(() => window.close(), 500);
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f6f1ec", color: "#342c2d", fontFamily: "system-ui, sans-serif" }}>
      <section style={{ width: "min(100%, 440px)", padding: 28, border: "1px solid #e8ded7", borderRadius: 18, background: "#fffdfa", boxShadow: "0 18px 50px #36292212" }}>
        <div style={{ color: "#a46776", fontSize: 12, fontWeight: 700, letterSpacing: 2 }}>BOOKVERSE · LIFESYNC</div>
        <h1 style={{ margin: "12px 0 8px", color: "#5c424a", fontFamily: "Georgia, serif", fontSize: 30, fontWeight: 500 }}>Share your bookshelf?</h1>
        <p style={{ margin: 0, color: "#837778", fontSize: 14, lineHeight: 1.65 }}>
          Send your book titles, authors, and reading progress to LifeSync. Your PDFs, notes, bookmarks, and annotations stay in BookVerse.
        </p>
        {!targetOrigin && <p role="alert" style={{ marginTop: 18, color: "#a24f64", fontSize: 13 }}>This share link is missing a valid LifeSync address. Open Sync books from the LifeSync Library page again.</p>}
        {error && <p role="alert" style={{ marginTop: 18, color: "#a24f64", fontSize: 13 }}>{error}</p>}
        <div style={{ margin: "20px 0", padding: 14, borderRadius: 12, background: "#f8f3ef", color: "#76686a", fontSize: 13 }}>
          {loading ? "Loading your BookVerse library…" : `${books.length} ${books.length === 1 ? "book" : "books"} ready to share`}
        </div>
        {shared ? (
          <p role="status" style={{ color: "#647b5d", fontSize: 14 }}>Your bookshelf has been sent to LifeSync. You can close this window.</p>
        ) : (
          <button type="button" onClick={shareBooks} disabled={!targetOrigin || loading} style={{ width: "100%", minHeight: 44, border: 0, borderRadius: 10, background: "#a46776", color: "white", fontSize: 14, fontWeight: 650, cursor: "pointer", opacity: !targetOrigin || loading ? 0.5 : 1 }}>
            Share bookshelf with LifeSync
          </button>
        )}
        <p style={{ margin: "16px 0 0", color: "#a09391", fontSize: 11, lineHeight: 1.5 }}>Sharing is one-time and requires your click. LifeSync stores the metadata in this browser.</p>
      </section>
    </main>
  );
}
