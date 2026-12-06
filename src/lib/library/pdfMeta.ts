import { generateCoverDataUrl } from "./cover";

export interface PdfMeta {
  title: string;
  author: string;
  pageCount: number;
  coverDataUrl: string;
}

const prettyName = (fileName: string) =>
  fileName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim() || "Untitled book";

/**
 * Reads title/author/page count and renders page 1 as a cover.
 * Falls back to a generated cover if anything fails, so upload never breaks.
 * Self-contained: does not touch the existing pdfProcessor / reader code.
 */
export async function extractPdfMeta(file: File): Promise<PdfMeta> {
  const fallbackTitle = prettyName(file.name);
  try {
    const pdfjs = await import("pdfjs-dist");
    if (!pdfjs.GlobalWorkerOptions.workerSrc) {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();
    }
    const data = new Uint8Array(await file.arrayBuffer());
    const task = pdfjs.getDocument({ data });
    const doc = await task.promise;
    const meta = await doc.getMetadata().catch(() => null);
    const info = (meta?.info ?? {}) as Record<string, unknown>;
    const title = typeof info.Title === "string" && info.Title.trim() ? info.Title.trim() : fallbackTitle;
    const author = typeof info.Author === "string" ? info.Author.trim() : "";

    let coverDataUrl = "";
    try {
      const page = await doc.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: 360 / base.width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const ctx = canvas.getContext("2d");
      if (ctx) {
        await page.render({ canvas, canvasContext: ctx, viewport } as Parameters<typeof page.render>[0]).promise;
        coverDataUrl = canvas.toDataURL("image/jpeg", 0.8);
      }
    } catch {
      /* fall through to generated cover */
    }
    const pageCount = doc.numPages;
    await task.destroy();
    return { title, author, pageCount, coverDataUrl: coverDataUrl || generateCoverDataUrl(title, author) };
  } catch {
    return { title: fallbackTitle, author: "", pageCount: 0, coverDataUrl: generateCoverDataUrl(fallbackTitle, "") };
  }
}
