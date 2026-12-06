import { copyFileSync } from "node:fs";
import { resolve } from "node:path";

const source = resolve("node_modules/pdfjs-dist/build/pdf.worker.min.mjs");
const destination = resolve("public/pdf.worker.min.mjs");

copyFileSync(source, destination);

