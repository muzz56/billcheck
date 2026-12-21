// Builds the downloadable sample PDFs in public/samples from the fictional
// sample specs, so visitors (and the end-to-end tests) can try a real upload.
// Run: npx tsx scripts/make-sample-pdfs.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { renderBill } from "../lib/core/billText";
import { SAMPLE_CASES } from "../lib/core/samples";

async function main() {
  mkdirSync("public/samples", { recursive: true });
  // One PDF per bill, so a two-month sample is two uploads, like real statements.
  for (const c of SAMPLE_CASES) {
    for (const [bi, spec] of c.bills.entries()) {
      const doc = await PDFDocument.create();
      doc.setTitle(`${spec.provider} sample bill (fictional)`);
      doc.setProducer("BillCheck sample generator");
      const font = await doc.embedFont(StandardFonts.Helvetica);
      const bold = await doc.embedFont(StandardFonts.HelveticaBold);
      {
        const page = doc.addPage([612, 792]);
        const text = renderBill({ ...spec, style: 1 });
        let y = 750;
        page.drawText("SAMPLE · FICTIONAL BILL", {
          x: 430,
          y: 760,
          size: 8,
          font: bold,
          color: rgb(0.8, 0.1, 0.35),
        });
        for (const raw of text.split("\n")) {
          const line = raw.trimEnd();
          if (!line) {
            y -= 7;
            continue;
          }
          const m = line.match(/^(.*?\S)\s{2,}(-?[$£]?[\d,]+\.\d{2})$/);
          const isHeader =
            /^[A-Z0-9 &'-]{4,}$/.test(line) ||
            /^(Plans|Devices|Credits|Add-ons|Usage|Fees|Taxes|Internet|Equipment|TV service|Electric service|Other charges|Plan|Fees and adjustments|One-time charges|Taxes and government fees|Important messages)$/.test(
              line,
            );
          const f = isHeader ? bold : font;
          const size = line === spec.provider.toUpperCase() ? 15 : 10;
          if (m) {
            page.drawText(m[1], { x: 54, y, size, font: f });
            const w = f.widthOfTextAtSize(m[2], size);
            page.drawText(m[2], { x: 558 - w, y, size, font: f });
          } else {
            page.drawText(line.replace(/£/g, "GBP "), {
              x: 54,
              y,
              size,
              font: f,
            });
          }
          y -= size + 4;
        }
      }
      writeFileSync(
        `public/samples/${c.bills.length > 1 ? `${c.id}-${bi + 1}` : c.id}.pdf`,
        await doc.save(),
      );
    }
  }
  console.log("wrote public/samples/*.pdf");
}
main();
