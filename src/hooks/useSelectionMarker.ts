"use client";

import { useEffect, useRef } from "react";
import type { NormRect } from "@/types/library";

export interface SelectionMark {
  page: number;
  rects: NormRect[];
  text: string;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * When enabled, turns a finished text selection inside an element marked
 * `data-bv-page="<pageNumber>"` into page-relative (0..1) rectangles.
 * Works with the PDF.js text layer, so selection is never blocked.
 */
export function useSelectionMarker(enabled: boolean, onMark: (m: SelectionMark) => void) {
  const cb = useRef(onMark);
  useEffect(() => {
    cb.current = onMark;
  });

  useEffect(() => {
    if (!enabled) return;
    const handler = () => {
      // Wait a tick so the browser has finalised the selection.
      setTimeout(() => {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        const node = range.commonAncestorContainer;
        const el = node instanceof Element ? node : node.parentElement;
        const pageEl = el?.closest<HTMLElement>("[data-bv-page]");
        if (!pageEl) return;
        const page = Number(pageEl.dataset.bvPage);
        const box = pageEl.getBoundingClientRect();
        if (!page || box.width === 0 || box.height === 0) return;
        const rects: NormRect[] = Array.from(range.getClientRects())
          .filter((r) => r.width > 1 && r.height > 1)
          .map((r) => ({
            x: clamp((r.left - box.left) / box.width),
            y: clamp((r.top - box.top) / box.height),
            w: clamp(r.width / box.width),
            h: clamp(r.height / box.height),
          }));
        const text = sel.toString();
        if (rects.length === 0 || !text.trim()) return;
        cb.current({ page, rects, text });
        sel.removeAllRanges();
      }, 0);
    };
    document.addEventListener("pointerup", handler);
    document.addEventListener("keyup", handler);
    return () => {
      document.removeEventListener("pointerup", handler);
      document.removeEventListener("keyup", handler);
    };
  }, [enabled]);
}
