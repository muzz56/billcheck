import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCoreExports } from "@/eval/exports";

describe("core contract", () => {
  it("eval/cases.json and docs/analysis.schema.json are up to date (run npm run export:core)", () => {
    const { cases, schema } = buildCoreExports();
    expect(readFileSync("eval/cases.json", "utf8")).toBe(cases);
    expect(readFileSync("docs/analysis.schema.json", "utf8")).toBe(schema);
  });

  it("lib/core stays portable: only zod and relative imports, no DOM, Node, Next.js or network", () => {
    const files = readdirSync("lib/core").filter((f) => f.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(5);
    for (const f of files) {
      const src = readFileSync(`lib/core/${f}`, "utf8");
      const imports = [...src.matchAll(/^\s*import[^"']*["']([^"']+)["']/gm)].map((m) => m[1]);
      for (const spec of imports) expect([f, spec]).toSatisfy(([, s]: string[]) => s === "zod" || s.startsWith("./"));
      const code = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      expect(code, f).not.toMatch(/\b(window|document|navigator|localStorage|fetch|XMLHttpRequest|process|require|Buffer)\b\s*[.(]/);
    }
  });
});
