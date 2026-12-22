import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { relative } from "node:path";
import { ESLint } from "eslint";
import * as prettier from "prettier";

const hash = (text) => createHash("sha256").update(text).digest("hex");

export async function findings(mode) {
  const sources = readdirSync("src", { recursive: true })
    .filter((name) => /\.(tsx?|css)$/.test(name))
    .map((name) => "src/" + name)
    .sort();
  if (!sources.length) throw new Error("Missing web sources");
  const results = [];
  if (mode === "format") {
    for (const file of sources) {
      const text = readFileSync(file, "utf8");
      if (!(await prettier.check(text, { filepath: file }))) {
        results.push([file, hash(text)]);
      }
    }
  } else if (mode === "lint") {
    const eslint = new ESLint({ allowInlineConfig: false });
    const files = sources.filter((file) => !file.endsWith(".css"));
    const reports = await eslint.lintFiles(files);
    if (reports.length !== files.length) throw new Error("Incomplete lint");
    for (const { filePath, messages } of reports) {
      const file = relative(process.cwd(), filePath);
      const lines = readFileSync(filePath, "utf8").split("\n");
      for (const { line, column, ruleId, message, severity } of messages) {
        if (!ruleId) throw new Error(file + ": " + message);
        results.push([
          file,
          line,
          column,
          ruleId,
          message,
          severity,
          hash(lines[line - 1]),
        ]);
      }
    }
  } else throw new Error("Expected format or lint");
  return results;
}
