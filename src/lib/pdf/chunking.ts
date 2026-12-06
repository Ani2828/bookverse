
import type {
  PdfPage,
  DocumentChunk,
  ChunkingOptions,
} from "@/types/pdf";

const DEFAULTS = {
  targetTokens: 600,
  minTokens: 150,
  maxTokens: 850,
  overlapTokens: 60,
};

// Approximate sizing only. Not an exact Gemini tokenizer.
export function estimateTokens(text: string): number {
  return Math.ceil(text.trim().length / 4);
}

function isHeading(text: string): boolean {
  const value = text.trim();

  return (
    /^(chapter|unit|module|section)\s+[\dIVX]+/i.test(value) ||
    /^\d+(\.\d+)*\.?\s+[A-Z]/.test(value) ||
    /^(appendix|references|bibliography|conclusion)\b/i.test(value)
  );
}

function splitOversizedText(
  text: string,
  maxTokens: number
): string[] {
  const sentences =
    text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];

  const result: string[] = [];

  for (const sentence of sentences) {
    const clean = sentence.trim();

    if (!clean) continue;

    if (estimateTokens(clean) <= maxTokens) {
      result.push(clean);
      continue;
    }

    const words = clean.split(/\s+/);
    let current = "";

    for (const word of words) {
      const candidate = current
        ? `${current} ${word}`
        : word;

      if (
        estimateTokens(candidate) > maxTokens &&
        current
      ) {
        result.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }

    if (current) result.push(current);
  }

  return result;
}

function getOverlap(text: string, limit: number): string {
  const words = text.trim().split(/\s+/);
  const result: string[] = [];

  for (let i = words.length - 1; i >= 0; i--) {
    const candidate = [words[i], ...result].join(" ");

    if (estimateTokens(candidate) > limit) break;

    result.unshift(words[i]);
  }

  return result.join(" ");
}

export function createSemanticChunks(
  pages: PdfPage[],
  bookId: string,
  options: ChunkingOptions = {}
): DocumentChunk[] {
  const config = {
    ...DEFAULTS,
    ...options,
  };

  if (
    config.minTokens <= 0 ||
    config.targetTokens < config.minTokens ||
    config.maxTokens < config.targetTokens ||
    config.overlapTokens < 0 ||
    config.overlapTokens >= config.maxTokens
  ) {
    throw new Error("Invalid chunking configuration.");
  }

  const chunks: DocumentChunk[] = [];

  let currentText = "";
  let currentPageStart = 0;
  let currentPageEnd = 0;
  let currentChapter = "General";
  let chunkNumber = 0;

  function flush() {
    const text = currentText.trim();

    if (!text) return;

    chunks.push({
      id: `${bookId}-chunk-${++chunkNumber}`,
      bookId,
      chapter: currentChapter,
      text,
      pageStart: currentPageStart,
      pageEnd: currentPageEnd,
      tokenEstimate: estimateTokens(text),
    });
  }

  for (const page of pages) {
    if (!page.text.trim()) continue;

    // PDF.js may expose line breaks rather than paragraph breaks.
    const lines = page.text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);

    let paragraph = "";

    const paragraphs: string[] = [];

    for (const line of lines) {
      if (isHeading(line)) {
        if (paragraph) {
          paragraphs.push(paragraph);
          paragraph = "";
        }

        paragraphs.push(line);
      } else {
        paragraph = paragraph
          ? `${paragraph} ${line}`
          : line;
      }
    }

    if (paragraph) paragraphs.push(paragraph);

    for (const item of paragraphs) {
      if (isHeading(item)) {
        flush();

        currentText = "";
        currentPageStart = 0;
        currentPageEnd = 0;
        currentChapter = item;

        continue;
      }

      const pieces = splitOversizedText(
        item,
        config.maxTokens
      );

      for (const piece of pieces) {
        const candidate = currentText
          ? `${currentText}\n\n${piece}`
          : piece;

        if (
          currentText &&
          estimateTokens(candidate) > config.targetTokens &&
          estimateTokens(currentText) >= config.minTokens
        ) {
          const previousText = currentText;
          const previousPageEnd = currentPageEnd;

          flush();

          const overlap = getOverlap(
            previousText,
            config.overlapTokens
          );

          currentText = overlap
            ? `${overlap}\n\n${piece}`
            : piece;

          currentPageStart = previousPageEnd;
          currentPageEnd = page.pageNumber;
        } else {
          if (!currentText) {
            currentPageStart = page.pageNumber;
          }

          currentText = candidate;
          currentPageEnd = page.pageNumber;
        }
      }
    }
  }

  flush();

  return chunks;
}
