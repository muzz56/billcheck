// Renders the PNG app icons in public/icons from app/icon.svg (needs Chrome).
// Run: node scripts/make-icons.mjs
import { readFileSync } from "node:fs";
import puppeteer from "puppeteer-core";

const svg = readFileSync("app/icon.svg", "utf8");
const b = await puppeteer.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true });
const p = await b.newPage();
for (const [name, size, pad] of [["icon-192", 192, 0], ["icon-512", 512, 0], ["maskable-512", 512, 0.18]]) {
  await p.setViewport({ width: size, height: size });
  const inner = Math.round(size * (1 - pad * 2));
  await p.setContent(
    `<html><body style="margin:0;background:${pad ? "#0d1517" : "transparent"};display:grid;place-items:center;width:${size}px;height:${size}px">` +
      svg.replace("<svg ", `<svg width="${inner}" height="${inner}" `) +
      "</body></html>",
  );
  await p.screenshot({ path: `public/icons/${name}.png`, omitBackground: !pad });
}
await b.close();
console.log("wrote public/icons/*.png");
