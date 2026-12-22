import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const temp = mkdtempSync(join(tmpdir(), "web-quality-"));
const cwd = join(temp, "web-admin");
function rejects(script, expected) {
  const result = spawnSync("npm", ["run", script], {
    cwd,
    encoding: "utf8",
    timeout: 90000,
  });
  const log = result.stdout + result.stderr;
  assert.equal(result.status, 1, log);
  for (const text of expected) assert.ok(log.includes(text), text + "\n" + log);
  console.log("Detected", script, ...expected);
}
try {
  mkdirSync(cwd);
  for (const file of [
    "package.json",
    "eslint.config.mjs",
    ".dependency-cruiser.cjs",
    "quality",
    "src",
  ]) {
    cpSync(file, join(cwd, file), { recursive: true });
  }
  symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "dir");
  const shared = "../supabase/functions/_shared";
  mkdirSync(join(cwd, shared), { recursive: true });
  writeFileSync(
    join(cwd, shared, "score-session.ts"),
    "export const probe = true;",
  );
  writeFileSync(
    join(cwd, shared, "private.ts"),
    "export const secret = false;",
  );
  writeFileSync(join(cwd, "src/probe.ts"), "const unusedProbe=1\n");
  rejects("format:check", ["New or changed format src/probe.ts"]);
  rejects("lint", ["New or changed lint src/probe.ts", "no-unused-vars"]);
  writeFileSync(
    join(cwd, "src/scoreLogic.ts"),
    `
    import "react";
    import "./dataApiCore";
    import "./scoreEntryHelpers";
    import "./missing";
    import "../../supabase/functions/_shared/private";
  `,
  );
  // The text reporter exits with the number of errors. Inspect the JSON rules and targets.
  const result = spawnSync(
    "npm",
    ["run", "--silent", "architecture", "--", "--output-type", "json"],
    {
      cwd,
      encoding: "utf8",
      timeout: 90000,
      maxBuffer: 8 * 1024 * 1024,
    },
  );
  assert.ifError(result.error);
  assert.ok(result.stdout, result.stderr);
  const violations = JSON.parse(result.stdout).summary.violations;
  for (const [name, target] of [
    ["pure-score", /node_modules\/react\//],
    ["pure-score", /dataApiCore\.ts$/],
    ["no-backend-import", /private\.ts$/],
    ["no-cycle", /score/],
    ["resolve-imports", /missing/],
  ]) {
    assert.ok(
      violations.some((v) => v.rule.name === name && target.test(v.to)),
      name + " " + target + ": " + JSON.stringify(violations),
    );
    console.log("Detected", name, target);
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
