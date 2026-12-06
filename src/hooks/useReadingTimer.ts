"use client";

import { useEffect, useRef, useState } from "react";
import { newId, saveSession } from "@/lib/library/db";

/**
 * Counts active reading time (only while the tab is visible) and saves it
 * as a reading session for the book. Saves every 15s and on unmount.
 */
export function useReadingTimer(bookId: string | null) {
  const [seconds, setSeconds] = useState(0);
  const sessionId = useRef<string>("");
  const startedAt = useRef<number>(0);
  const secRef = useRef(0);

  useEffect(() => {
    if (!bookId) return;
    sessionId.current = newId();
    startedAt.current = Date.now();
    secRef.current = 0;
    // Reset the visible counter when switching books.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSeconds(0);

    const persist = () => {
      if (secRef.current > 0) {
        void saveSession({ id: sessionId.current, bookId, startedAt: startedAt.current, seconds: secRef.current });
      }
    };
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") {
        secRef.current += 1;
        setSeconds(secRef.current);
        if (secRef.current % 15 === 0) persist();
      }
    }, 1000);
    return () => {
      clearInterval(tick);
      persist();
    };
  }, [bookId]);

  return seconds;
}

export function formatDuration(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s.toString().padStart(2, "0")}s`;
  return `${s}s`;
}
