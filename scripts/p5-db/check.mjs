import assert from "node:assert/strict";
import { readFile, readdir, realpath } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { flow } from "./flow.mjs";
import pg from "pg";

const host = process.argv[2];
assert.match(host, /^\/tmp\/courtboard-p5\.[a-zA-Z0-9]{8}$/);
const config = {
  host,
  port: 5432,
  database: "postgres",
  user: "postgres",
  ssl: false,
  options: "-c statement_timeout=15000 -c lock_timeout=5000",
  connectionTimeoutMillis: 5000,
};
// Fail before the parent browser runner times out so the shell can stop the cluster.
setTimeout(() => {
  console.error("PostgreSQL test timeout");
  process.exit(1);
}, 145_000).unref();
const db = new pg.Client(config);
const sql = new URL("../../supabase/", import.meta.url);
let stage = "bootstrap";
try {
  await db.connect();
  const {
    rows: [server],
  } = await db.query(
    "select current_setting('data_directory') as dir, current_setting('plpgsql.check_asserts') as checks, inet_server_addr() as ip",
  );
  assert.equal(await realpath(server.dir), await realpath(host + "/data"));
  assert.equal(server.ip, null);
  assert.equal(server.checks, "on");
  await db.query(
    await readFile(new URL("bootstrap.sql", import.meta.url), "utf8"),
  );
  for (const dir of ["migrations", "tests"]) {
    const files = (await readdir(new URL(dir + "/", sql)))
      .filter((file) => file.endsWith(".sql"))
      .sort();
    if (dir === "tests") {
      for (const required of [
        "p3_access.sql",
        "p4_mobile_score.sql",
        "p5_result.sql",
        "function_privileges.sql",
      ])
        assert.ok(files.includes(required), "Missing " + required);
    }
    let count = 0;
    for (const file of files) {
      stage = dir + "/" + file;
      if (stage === "migrations/20260910153000_schedule_hvv_delivery.sql")
        continue;
      await db.query(await readFile(new URL(stage, sql), "utf8"));
      count++;
      if (dir === "tests") console.log("Passed", file);
    }
    console.log(dir, count);
  }
  if (process.argv[3]) {
    stage = "A1-A6 browser integration";
    const { testResult } = await import(pathToFileURL(process.argv[3]));
    await testResult((t, g) => flow(db, config, t, g));
  }
} catch (error) {
  console.error(stage, error.code, error.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
