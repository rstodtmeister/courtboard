import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Reviewed minimum percentages, using c8 12 on Node 22.24.0.
// An unloaded module is included even when its initial baseline is zero.
const baseline = {
  "scoreEntryHelpers.ts": { lines: 0, branches: 0 },
  "scoreEntryStorage.ts": { lines: 0, branches: 0 },
  "scoreLogic.ts": { lines: 32.24, branches: 31.81 },
  "scoreOutbox.ts": { lines: 95.6, branches: 80 },
  "scorePatch.ts": { lines: 100, branches: 77.77 },
  "scoreSaveQueue.ts": { lines: 100, branches: 100 },
  "scoreSession.ts": { lines: 100, branches: 82.5 },
};

const web = fileURLToPath(new URL("../", import.meta.url));
const c8 = fileURLToPath(import.meta.resolve("c8/bin/c8.js"));
const loader = import.meta.resolve("./coverage-loader.mjs");

function measure(cwd, reports, command, reporter) {
  execFileSync(
    process.execPath,
    [
      c8,
      "--all",
      "--include",
      "src/score*.ts",
      "--reports-dir",
      reports,
      "--reporter",
      reporter,
      "--reporter",
      "text",
      ...command,
    ],
    { cwd, stdio: "inherit" },
  );
  const result =
    reporter === "json" ? "coverage-final.json" : "coverage-summary.json";
  return JSON.parse(readFileSync(join(reports, result), "utf8"));
}

function verifyMapping(dir) {
  mkdirSync(join(dir, "src"));
  const probe = join(dir, "src/scoreProbe.ts");
  const unloaded = join(dir, "src/scoreUnloaded.ts");
  writeFileSync(
    probe,
    `export function sign(value: number) {
  if (value < 0) {
    return -1;
  }
  return 1;
}
`,
  );
  writeFileSync(unloaded, "export const unloaded = true;\n");
  const data = measure(
    dir,
    join(dir, "probe-report"),
    [
      process.execPath,
      "--import",
      loader,
      "--input-type=module",
      "-e",
      "import { sign } from './src/scoreProbe.ts'; sign(10);",
    ],
    "json",
  );
  const file = data[probe];
  const hit = (line) =>
    Object.entries(file.statementMap).find(
      ([, loc]) => loc.start.line === line,
    )?.[0];
  const missed = Object.keys(file.branchMap).find(
    (id) => file.branchMap[id].line === 2,
  );
  assert.equal(file.s[hit(3)], 0, "Unexecuted TS line counted");
  assert.ok(file.s[hit(5)] > 0, "Executed TS line missing");
  assert.deepEqual(file.b[missed], [0], "Unexecuted TS branch missing");
  assert.equal(data[unloaded].all, true, "Missing unloaded module");
}

function checkBaseline(summary) {
  const sources = readdirSync(join(web, "src"))
    .filter((name) => /^score.*\.ts$/.test(name))
    .sort();
  assert.deepEqual(
    sources,
    Object.keys(baseline).sort(),
    "Review changed score module list",
  );
  for (const [name, limits] of Object.entries(baseline)) {
    const metrics = summary[join(web, "src", name)];
    for (const [metric, min] of Object.entries(limits)) {
      const actual = metrics[metric].pct;
      assert.ok(
        Number.isFinite(actual) && actual >= min,
        `${name} ${metric}: ${actual}% < ${min}%`,
      );
    }
  }
}

const temp = realpathSync(mkdtempSync(join(tmpdir(), "score-coverage-")));
try {
  verifyMapping(temp);
  const summary = measure(
    web,
    join(temp, "report"),
    ["npm", "run", "test:score"],
    "json-summary",
  );
  checkBaseline(summary);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
