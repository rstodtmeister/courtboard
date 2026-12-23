// Disposable PostgreSQL (PGlite). Never connects to a server.
// npm install --prefix .local-tools/p3sql --save-exact @electric-sql/pglite@0.3.14
import { PGlite } from "../.local-tools/p3sql/node_modules/@electric-sql/pglite/dist/index.js";
import { readFile, readdir } from "node:fs/promises";

const db = new PGlite();
const sql = new URL("../supabase/", import.meta.url);
let stage = "bootstrap";
try {
  // Emulate legacy Supabase grants, auth claims and the Storage catalog only.
  await db.exec(await readFile(new URL("./p5-db/bootstrap.sql", import.meta.url), "utf8"));
  let applied = 0;
  for (const file of (await readdir(new URL("migrations/", sql))).sort()) {
    if (!file.endsWith(".sql") || file === "20260910153000_schedule_hvv_delivery.sql") continue;
    stage = file;
    const source = await readFile(new URL("migrations/" + file, sql), "utf8");
    // gen_random_uuid is built into PostgreSQL. pgcrypto itself is unavailable here.
    await db.exec(source.replace("create extension if not exists pgcrypto;", ""));
    applied++;
  }
  console.log(`Applied ${applied} migrations, excluding hosted scheduler and pgcrypto extension`);
  for (const file of (await readdir(new URL("tests/", sql))).sort()) {
    if (!file.endsWith(".sql")) continue;
    stage = file;
    await db.exec(await readFile(new URL("tests/" + file, sql), "utf8"));
    console.log("Passed", file);
  }
} catch (error) {
  console.error(stage, error.code, error.message, error.where);
  process.exitCode = 1;
} finally {
  await db.close();
}
