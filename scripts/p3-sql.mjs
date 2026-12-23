// Disposable PostgreSQL (PGlite). Never connects to a server.
// npm install --prefix .local-tools/p3sql --save-exact @electric-sql/pglite@0.3.14
import { PGlite } from "../.local-tools/p3sql/node_modules/@electric-sql/pglite/dist/index.js";
import { readFile, readdir } from "node:fs/promises";

const db = new PGlite();
const sql = new URL("../supabase/", import.meta.url);
let stage = "bootstrap";
try {
  // Emulate legacy Supabase grants, auth claims and the Storage catalog only.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create schema storage;
    grant usage on schema public, auth to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
    create table auth.users(id uuid primary key, last_sign_in_at timestamptz);
    create table auth.sessions(id uuid primary key, user_id uuid, created_at timestamptz, updated_at timestamptz);
    create function auth.jwt() returns jsonb language sql stable as $$
      select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$
      select (auth.jwt()->>'sub')::uuid $$;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(bucket_id text, name text);
    create function storage.foldername(text) returns text[] language sql immutable as $$
      select string_to_array($1, '/') $$;
    create function public.rls_auto_enable() returns event_trigger language plpgsql as $$ begin end; $$;
    set plpgsql.check_asserts = on;
  `);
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
