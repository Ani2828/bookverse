// Library, reader and annotation types for BOOKVERSE.
// Existing PDF types stay in src/types/pdf.ts — nothing here replaces them.

export type PaperTheme = "cream" | "ivory" | "white";
export type ReadingMode = "day" | "night" | "sepia";
export type LayoutMode = "single" | "double";

export interface BookRecord {
  id: string;
  title: string;
  author: string;
  fileName: string;
  fileSize: number; // bytes
  pageCount: number; // 0 if unknown
  addedAt: number; // epoch ms
  lastOpenedAt: number | null;
  favorite: boolean;
  collectionId: string | null;
  coverDataUrl: string;
  lastPage: number; // 1-based
}

export interface Collection {
  id: string;
  name: string;
}

export interface Bookmark {
  id: string;
  bookId: string;
  page: number;
  label: string;
  createdAt: number;
}

export interface ReadingSession {
  id: string;
  bookId: string;
  startedAt: number;
  seconds: number;
}

export type HighlightColor = "yellow" | "green" | "blue" | "pink" | "orange";
export type AnnotationKind = "highlight" | "underline" | "strike" | "note" | "pencil";

/** Rectangle in page-relative units (0..1) so it stays aligned at any zoom, screen size or layout mode. */
export interface NormRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Annotation {
  id: string;
  bookId: string;
  page: number; // 1-based
  kind: AnnotationKind;
  color: HighlightColor | string;
  rects?: NormRect[]; // highlight / underline / strike
  text?: string; // selected text for text marks
  note?: string; // sticky note body or comment
  point?: { x: number; y: number }; // sticky note anchor (0..1)
  path?: string; // pencil: SVG path with 0..1 coordinates
  createdAt: number;
}

export type AnnotationTool = "select" | "highlight" | "underline" | "strike" | "note" | "pencil" | "eraser";

export const HIGHLIGHT_HEX: Record<HighlightColor, string> = {
  yellow: "#fde047",
  green: "#86efac",
  blue: "#93c5fd",
  pink: "#f9a8d4",
  orange: "#fdba74",
};
