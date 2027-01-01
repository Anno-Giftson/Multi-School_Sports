#!/usr/bin/env node
/**
 * Applies the local migrations (and optionally the seed) to a hosted Supabase project through the
 * Management API. Useful where the CLI cannot reach the database directly.
 *
 *   SUPABASE_ACCESS_TOKEN=sbp_... SUPABASE_PROJECT_REF=abcdefghij node scripts/remote-apply.mjs
 *   SUPABASE_ACCESS_TOKEN=sbp_... SUPABASE_PROJECT_REF=abcdefghij node scripts/remote-apply.mjs --seed
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const token = process.env.SUPABASE_ACCESS_TOKEN;
const ref = process.env.SUPABASE_PROJECT_REF;
const withSeed = process.argv.includes("--seed") || process.argv.includes("--seed-only");
const seedOnly = process.argv.includes("--seed-only");
const markApplied = process.argv.includes("--mark-applied");

if (!token || !ref) {
  console.error("Set SUPABASE_ACCESS_TOKEN and SUPABASE_PROJECT_REF.");
  process.exit(1);
}

const root = new URL("..", import.meta.url).pathname;

async function runSql(sql, label) {
  const response = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: sql }),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`${label} failed (${response.status}): ${text.slice(0, 800)}`);
  }
  return text;
}

const migrationsDir = join(root, "supabase/migrations");
const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();

if (!seedOnly) {
  await runSql(
    `create schema if not exists supabase_migrations;
     create table if not exists supabase_migrations.schema_migrations (
       version text primary key,
       statements text[],
       name text,
       created_by text,
       idempotency_key text
     );`,
    "migration bookkeeping",
  );

  const appliedRaw = await runSql(
    `select coalesce(json_agg(version), '[]'::json) as versions from supabase_migrations.schema_migrations;`,
    "reading applied versions",
  );
  const applied = new Set(JSON.parse(appliedRaw)[0].versions);

  for (const file of files) {
    const [version, ...rest] = file.replace(/\.sql$/, "").split("_");
    if (applied.has(version)) {
      console.log(`skipped ${file} (already applied)`);
      continue;
    }
    if (!markApplied) {
      const sql = await readFile(join(migrationsDir, file), "utf8");
      await runSql(sql, file);
    }
    await runSql(
      `insert into supabase_migrations.schema_migrations (version, name, statements)
       values ('${version}', '${rest.join("_")}', null)
       on conflict (version) do nothing;`,
      `${file} bookkeeping`,
    );
    console.log(`applied ${file}`);
  }
}

if (withSeed) {
  const sql = await readFile(join(root, "supabase/seed.sql"), "utf8");
  await runSql(sql, "seed.sql");
  console.log("applied seed.sql");
}

const check = await runSql(
  `select
     (select count(*) from public.districts) as districts,
     (select count(*) from public.schools) as schools,
     (select count(*) from pg_policies where schemaname = 'public') as policies`,
  "verification",
);
console.log(`verification: ${check}`);
