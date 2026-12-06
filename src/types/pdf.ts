
export type PdfTextItem = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PdfPage = {
  pageNumber: number;

  // Text directly extracted from the PDF.
  nativeText: string;

  // Best available extracted text.
  text: string;

  textItems: PdfTextItem[];
  characterCount: number;

  // True when OCR is still required or the result needs review.
  needsOcr: boolean;

  extractionMethod: "pdf-text" | "ocr" | "none";

  // Tesseract confidence, from 0 to 100.
  // Null when OCR was not performed.
  ocrConfidence: number | null;
};

export type PdfMetadata = {
  title: string;
  author: string;
  pageCount: number;
  fileName: string;
  fileSize: number;
};

export type ProcessedPdf = {
  metadata: PdfMetadata;
  pages: PdfPage[];
  totalCharacters: number;
  pagesNeedingOcr: number[];
};

export type DocumentChunk = {
  id: string;
  bookId: string;
  chapter: string;
  text: string;
  pageStart: number;
  pageEnd: number;
  tokenEstimate: number;
};

export type ChunkingOptions = {
  targetTokens?: number;
  minTokens?: number;
  maxTokens?: number;
  overlapTokens?: number;
};
