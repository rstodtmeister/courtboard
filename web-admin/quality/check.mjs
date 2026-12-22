import { readFileSync } from "node:fs";
import { findings } from "./findings.mjs";

const mode = process.argv[2];
const actual = await findings(mode);
const baseline = JSON.parse(
  readFileSync(new URL("./reviewed.json", import.meta.url), "utf8"),
)[mode];
const remaining = baseline.map((entry) => JSON.stringify(entry));
for (const finding of actual) {
  const index = remaining.indexOf(JSON.stringify(finding));
  if (index >= 0) remaining.splice(index, 1);
  else {
    console.error("New or changed", mode, ...finding.slice(0, -1));
    process.exitCode = 1;
  }
}
for (const item of remaining) {
  console.error("Review obsolete", mode, ...JSON.parse(item).slice(0, -1));
  process.exitCode = 1;
}
console.log(mode, actual.length, "findings,", baseline.length, "reviewed");
