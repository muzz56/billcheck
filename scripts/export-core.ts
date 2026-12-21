// Writes language-neutral copies of the core contract:
//   eval/cases.json             every eval case: bill specs, rendered text, expected items, flags and changes
//   docs/analysis.schema.json   JSON Schema of the Analysis object the model and rules return
// Run: npm run export:core   (a test fails if these are out of date)
import { mkdirSync, writeFileSync } from "node:fs";
import { buildCoreExports } from "../eval/exports";

const { cases, schema } = buildCoreExports();
mkdirSync("docs", { recursive: true });
writeFileSync("eval/cases.json", cases);
writeFileSync("docs/analysis.schema.json", schema);
console.log("wrote eval/cases.json and docs/analysis.schema.json");
