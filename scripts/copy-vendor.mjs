// Copies browser-side workers and OCR data into public/vendor so the app
// never loads code or data from a third-party CDN. Runs on npm install.
import { cpSync, mkdirSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const out = "public/vendor";
const nm = "node_modules";
if (!existsSync(join(nm, "pdfjs-dist"))) process.exit(0);

mkdirSync(join(out, "tesseract/core"), { recursive: true });
mkdirSync(join(out, "tesseract/lang"), { recursive: true });

cpSync(join(nm, "pdfjs-dist/build/pdf.worker.min.mjs"), join(out, "pdf.worker.min.mjs"));
cpSync(join(nm, "tesseract.js/dist/worker.min.js"), join(out, "tesseract/worker.min.js"));
for (const f of readdirSync(join(nm, "tesseract.js-core"))) {
  if (/-lstm\.wasm\.js$/.test(f)) cpSync(join(nm, "tesseract.js-core", f), join(out, "tesseract/core", f));
}
cpSync(
  join(nm, "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"),
  join(out, "tesseract/lang/eng.traineddata.gz"),
);
console.log("billcheck: copied pdf.js and tesseract assets to public/vendor");
