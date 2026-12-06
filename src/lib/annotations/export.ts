import type { Annotation, BookRecord } from "@/types/library";

const COLOR_LABEL: Record<string, string> = {
  yellow: "Important definition",
  green: "Key point",
  blue: "Reference",
  pink: "Revisit",
  orange: "Example",
};

/** Builds a Markdown study sheet from a book's annotations, grouped by page. */
export function annotationsToMarkdown(book: Pick<BookRecord, "title" | "author">, items: Annotation[]): string {
  const sorted = [...items].sort((a, b) => a.page - b.page || a.createdAt - b.createdAt);
  const lines: string[] = [`# Notes — ${book.title}`];
  if (book.author) lines.push(`*${book.author}*`);
  lines.push("", `${sorted.length} annotation${sorted.length === 1 ? "" : "s"}`, "");

  let page = -1;
  for (const a of sorted) {
    if (a.page !== page) {
      page = a.page;
      lines.push(`## Page ${page}`, "");
    }
    if (a.kind === "note") {
      lines.push(`- 📝 **Note:** ${a.note ?? ""}`);
    } else if (a.kind === "pencil") {
      lines.push(`- ✏️ Hand-drawn mark`);
    } else if (a.text) {
      const tag = a.kind === "highlight" ? COLOR_LABEL[a.color] ?? "Highlight" : a.kind;
      lines.push(`- **${tag}:** ${a.text.replace(/\s+/g, " ").trim()}`);
      if (a.note) lines.push(`  - Comment: ${a.note}`);
    }
  }
  return lines.join("\n") + "\n";
}

export function downloadTextFile(fileName: string, content: string, mime = "text/markdown") {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
