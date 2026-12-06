
import type {
  PdfPage,
  PdfTextItem,
  ProcessedPdf,
} from "@/types/pdf";

type PdfJsTextItem = {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
  hasEOL?: boolean;
};

type OcrWorker = {
  recognize(
    image: HTMLCanvasElement
  ): Promise<{
    data: {
      text: string;
      confidence: number;
    };
  }>;
  terminate(): Promise<unknown>;
};

const OCR_RENDER_SCALE = 3;
const OCR_MIN_CONFIDENCE = 50;
const MIN_EXTRACTED_CHARACTERS = 30;

/**
 * Improves scanned page image quality before OCR.
 * Preserves grayscale detail instead of applying aggressive
 * black-and-white thresholding, which can damage handwriting.
 */
function preprocessCanvas(canvas: HTMLCanvasElement): void {
  const context = canvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!context) {
    throw new Error("Could not create image preprocessing context.");
  }

  const imageData = context.getImageData(
    0,
    0,
    canvas.width,
    canvas.height
  );

  const pixels = imageData.data;

  const contrast = 1.35;
  const brightness = 5;

  for (let i = 0; i < pixels.length; i += 4) {
    const red = pixels[i];
    const green = pixels[i + 1];
    const blue = pixels[i + 2];

    // Convert RGB to grayscale using luminance.
    let gray =
      0.299 * red +
      0.587 * green +
      0.114 * blue;

    // Increase contrast while retaining grayscale detail.
    gray = (gray - 128) * contrast + 128 + brightness;

    // Whiten nearly white paper background.
    if (gray > 238) {
      gray = 255;
    }

    gray = Math.max(0, Math.min(255, gray));

    pixels[i] = gray;
    pixels[i + 1] = gray;
    pixels[i + 2] = gray;
  }

  context.putImageData(imageData, 0, 0);
}

/**
 * Determines whether OCR output is usable enough
 * to enter the knowledge-processing pipeline.
 */
function isOcrResultUsable(
  text: string,
  confidence: number
): boolean {
  const normalizedText = text.trim();

  if (normalizedText.length < MIN_EXTRACTED_CHARACTERS) {
    return false;
  }

  if (confidence < OCR_MIN_CONFIDENCE) {
    return false;
  }

  // Reject results containing almost entirely symbols.
  const meaningfulCharacters =
    normalizedText.match(/[\p{L}\p{N}]/gu) ?? [];

  const meaningfulRatio =
    meaningfulCharacters.length / normalizedText.length;

  return meaningfulRatio >= 0.45;
}

export async function processPdfFile(
  file: File
): Promise<ProcessedPdf> {
  if (
    file.type !== "application/pdf" &&
    !file.name.toLowerCase().endsWith(".pdf")
  ) {
    throw new Error("Please upload a valid PDF file.");
  }

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

  pdfjs.GlobalWorkerOptions.workerSrc =
    "/pdf.worker.min.mjs";

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
  });

  const pdf = await loadingTask.promise;

  let ocrWorker: OcrWorker | null = null;

  try {
    const metadata = await pdf.getMetadata();

    const info = metadata.info as {
      Title?: string;
      Author?: string;
    };

    const pages: PdfPage[] = [];
    const pagesNeedingOcr: number[] = [];

    let totalCharacters = 0;

    for (
      let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++
    ) {
      const page = await pdf.getPage(pageNumber);

      try {
        // -----------------------------------------
        // 1. NATIVE PDF TEXT EXTRACTION
        // -----------------------------------------

        const content = await page.getTextContent();

        const textItems: PdfTextItem[] = [];
        const lines: string[] = [];

        let currentLine = "";

        for (const rawItem of content.items) {
          if (!("str" in rawItem)) continue;

          const item = rawItem as PdfJsTextItem;
          const value = item.str ?? "";

          if (!value) continue;

          const transform = item.transform ?? [];

          if (value.trim()) {
            textItems.push({
              text: value,
              x: transform[4] ?? 0,
              y: transform[5] ?? 0,
              width: item.width ?? 0,
              height: item.height ?? 0,
            });
          }

          currentLine += value;

          if (item.hasEOL) {
            if (currentLine.trim()) {
              lines.push(currentLine.trim());
            }

            currentLine = "";
          }
        }

        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }

        const nativeText = lines.join("\n").trim();

        let text = nativeText;

        let extractionMethod: PdfPage["extractionMethod"] =
          nativeText.length >= MIN_EXTRACTED_CHARACTERS
            ? "pdf-text"
            : "none";

        let ocrConfidence: number | null = null;

        // -----------------------------------------
        // 2. SMART OCR FALLBACK
        // -----------------------------------------

        if (
          nativeText.length < MIN_EXTRACTED_CHARACTERS
        ) {
          try {
            if (!ocrWorker) {
              const { createWorker } = await import("tesseract.js");

              ocrWorker = (await createWorker(
                "eng"
              )) as unknown as OcrWorker;
            }

            // Render at higher resolution.
            const viewport = page.getViewport({
              scale: OCR_RENDER_SCALE,
            });

            const canvas = document.createElement("canvas");

            const context = canvas.getContext("2d", {
              willReadFrequently: true,
            });

            if (!context) {
              throw new Error(
                "Could not create OCR canvas."
              );
            }

            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);

            try {
              // Render original PDF page.
              await page.render({
                canvas,
                canvasContext: context,
                viewport,
              }).promise;

              // Improve image contrast and background.
              preprocessCanvas(canvas);

              // Recognize processed image.
              const result = await ocrWorker.recognize(canvas);

              const ocrText = result.data.text.trim();

              ocrConfidence = result.data.confidence;

              if (
                ocrText.length > nativeText.length
              ) {
                text = ocrText;
                extractionMethod = "ocr";
              }
            } finally {
              // Release the large image buffer.
              canvas.width = 0;
              canvas.height = 0;
            }
          } catch (ocrError) {
            console.error(
              `OCR failed on page ${pageNumber}:`,
              ocrError
            );
          }
        }

        // -----------------------------------------
        // 3. OCR QUALITY VALIDATION
        // -----------------------------------------

        const ocrUsable =
          extractionMethod === "ocr" &&
          ocrConfidence !== null &&
          isOcrResultUsable(text, ocrConfidence);

        const needsOcr =
          extractionMethod === "none" ||
          (extractionMethod === "ocr" && !ocrUsable);

        if (needsOcr) {
          pagesNeedingOcr.push(pageNumber);
        }

        // -----------------------------------------
        // 4. STORE PAGE RESULT
        // -----------------------------------------

        totalCharacters += text.length;

        pages.push({
          pageNumber,
          nativeText,
          text,
          textItems,
          characterCount: text.length,
          needsOcr,
          extractionMethod,
          ocrConfidence,
        });
      } finally {
        page.cleanup();
      }
    }

    return {
      metadata: {
        title:
          info.Title?.trim() ||
          file.name.replace(/\.pdf$/i, ""),

        author: info.Author?.trim() || "Unknown",

        pageCount: pdf.numPages,

        fileName: file.name,

        fileSize: file.size,
      },

      pages,

      totalCharacters,

      pagesNeedingOcr,
    };
  } finally {
    try {
      if (ocrWorker) {
        await ocrWorker.terminate();
      }
    } finally {
      await loadingTask.destroy();
    }
  }
}
