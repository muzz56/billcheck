"use client";
/**
 * Text extraction in the browser. PDFs go through pdf.js; photos and scanned
 * PDFs go through Tesseract (OCR). Nothing here touches the network except
 * loading our own worker and language files from /vendor.
 */

export type Progress = (p: { stage: "reading" | "ocr"; ratio: number }) => void;

const MAX_PAGES = 8;
const MAX_FILE_BYTES = 15 * 1024 * 1024;

export class ExtractError extends Error {}

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
}

/** Rebuilds reading-order lines from pdf.js text items using their y position. */
function itemsToLines(items: TextItemLike[]): string {
  const rows: { y: number; items: TextItemLike[] }[] = [];
  for (const item of items) {
    if (!item.str.trim()) continue;
    const y = item.transform[5];
    let row = rows.find((r) => Math.abs(r.y - y) < 3);
    if (!row) rows.push((row = { y, items: [] }));
    row.items.push(item);
  }
  rows.sort((a, b) => b.y - a.y);
  return rows
    .map((r) => {
      r.items.sort((a, b) => a.transform[4] - b.transform[4]);
      let line = "";
      let lastEnd = -Infinity;
      for (const it of r.items) {
        const x = it.transform[4];
        const gap = x - lastEnd;
        if (line) line += gap > 24 ? "    " : gap > 1.5 ? " " : "";
        line += it.str;
        lastEnd = x + it.width;
      }
      return line.trimEnd();
    })
    .join("\n");
}

let ocrWorker: Promise<import("tesseract.js").Worker> | null = null;
let ocrListener: ((ratio: number) => void) | null = null;

async function getOcrWorker() {
  if (!ocrWorker) {
    ocrWorker = (async () => {
      const { createWorker, OEM } = await import("tesseract.js");
      return createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: "/vendor/tesseract/worker.min.js",
        corePath: "/vendor/tesseract/core",
        langPath: "/vendor/tesseract/lang",
        gzip: true,
        logger: (m: { status: string; progress: number }) => {
          if (m.status === "recognizing text") ocrListener?.(m.progress);
        },
      });
    })();
    ocrWorker.catch(() => (ocrWorker = null));
  }
  return ocrWorker;
}

async function ocr(image: HTMLCanvasElement | ImageBitmap | Blob, onProgress: (r: number) => void) {
  const worker = await getOcrWorker();
  ocrListener = onProgress;
  try {
    let source: HTMLCanvasElement | Blob;
    if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) {
      const c = document.createElement("canvas");
      c.width = image.width;
      c.height = image.height;
      c.getContext("2d")!.drawImage(image, 0, 0);
      source = c;
    } else {
      source = image as HTMLCanvasElement | Blob;
    }
    const { data } = await worker.recognize(source);
    return data.text;
  } finally {
    ocrListener = null;
  }
}

/** Downscales very large photos so OCR stays fast on phones. */
async function prepareImage(file: File): Promise<HTMLCanvasElement> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ExtractError("We couldn't open this image. Try a JPG or PNG photo or screenshot.");
  }
  const maxSide = 2400;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.filter = "grayscale(1) contrast(1.15)";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

export async function extractText(file: File, onProgress: Progress): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new ExtractError("That file is over 15 MB. Try a smaller PDF or a screenshot of the charges.");
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (isPdf) return extractPdf(file, onProgress);
  if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|heic|gif|bmp)$/i.test(file.name)) {
    onProgress({ stage: "ocr", ratio: 0 });
    const canvas = await prepareImage(file);
    const text = await ocr(canvas, (r) => onProgress({ stage: "ocr", ratio: r }));
    return clean(text);
  }
  if (file.type.startsWith("text/") || /\.txt$/i.test(file.name)) return clean(await file.text());
  throw new ExtractError("BillCheck reads PDFs and photos (JPG, PNG). This file type isn't supported.");
}

async function extractPdf(file: File, onProgress: Progress): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  onProgress({ stage: "reading", ratio: 0 });
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc;
  try {
    doc = await task.promise;
  } catch (err) {
    if ((err as Error)?.name === "PasswordException") {
      throw new ExtractError("This PDF is password-protected. Open it, print it to a new PDF without a password, and try again.");
    }
    throw new ExtractError("We couldn't read this PDF. It may be damaged. Try downloading it again or use a screenshot.");
  }
  const pages = Math.min(doc.numPages, MAX_PAGES);
  const texts: string[] = [];
  for (let i = 1; i <= pages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    texts.push(itemsToLines(content.items as TextItemLike[]));
    onProgress({ stage: "reading", ratio: i / pages });
  }
  let text = clean(texts.join("\n\n"));

  // Scanned PDF: no text layer, so render each page and OCR it.
  if (text.replace(/\s/g, "").length < 40) {
    const ocrTexts: string[] = [];
    for (let i = 1; i <= Math.min(pages, 3); i++) {
      const page = await doc.getPage(i);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
      ocrTexts.push(
        await ocr(canvas, (r) => onProgress({ stage: "ocr", ratio: (i - 1 + r) / Math.min(pages, 3) })),
      );
    }
    text = clean(ocrTexts.join("\n\n"));
  }
  await task.destroy();
  if (text.replace(/\s/g, "").length < 40) {
    throw new ExtractError("We couldn't find any text in this file. Try a clearer photo, with the charges in focus.");
  }
  return text;
}

function clean(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
