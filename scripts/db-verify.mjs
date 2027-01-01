#!/usr/bin/env node
/**
 * Database verification without Docker.
 *
 * Applies every migration to a throwaway Postgres cluster that mimics the Supabase
 * environment (roles, auth schema, auth.uid()), loads the seed, then runs the pgTAP suite.
 * On machines with Docker, `npm run db:reset && npm run db:test` exercises the same SQL
 * through the Supabase CLI.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const tmp = join(root, ".tmp", "pg");
const dataDir = join(tmp, "data");
const socketDir = join(tmp, "sock");
const logFile = join(tmp, "postgres.log");
const port = process.env.PGVERIFY_PORT ?? "55432";
const dbName = "platform_verify";
const keep = process.argv.includes("--keep");

function binDir() {
  const fromConfig = spawnSync("pg_config", ["--bindir"], { encoding: "utf8" });
  if (fromConfig.status === 0) return fromConfig.stdout.trim();

  const base = "/usr/lib/postgresql";
  if (existsSync(base)) {
    const versions = readdirSync(base).sort((a, b) => Number(b) - Number(a));
    if (versions[0]) return join(base, versions[0], "bin");
  }
  throw new Error("PostgreSQL server binaries not found. Install postgresql and postgresql-pgtap.");
}

const bin = binDir();

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: "inherit", ...options });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(" ")} failed with exit code ${result.status}`);
  }
}

function psqlFile(file, extraArgs = []) {
  run(join(bin, "psql"), [
    "-h", socketDir, "-p", port, "-U", "postgres", "-d", dbName,
    "-v", "ON_ERROR_STOP=1", "-q", ...extraArgs, "-f", file,
  ]);
}

function sql(statement) {
  run(join(bin, "psql"), [
    "-h", socketDir, "-p", port, "-U", "postgres", "-d", "postgres",
    "-v", "ON_ERROR_STOP=1", "-q", "-c", statement,
  ]);
}

function stopServer() {
  if (!existsSync(join(dataDir, "postmaster.pid"))) return;
  spawnSync(join(bin, "pg_ctl"), ["-D", dataDir, "stop", "-m", "fast"], { stdio: "inherit" });
}

try {
  mkdirSync(socketDir, { recursive: true });

  if (!existsSync(join(dataDir, "PG_VERSION"))) {
    console.log("==> initdb");
    run(join(bin, "initdb"), ["-D", dataDir, "-U", "postgres", "--auth=trust", "-E", "UTF8", "--locale=C"]);
  }

  stopServer();
  console.log("==> starting postgres");
  run(join(bin, "pg_ctl"), [
    "-D", dataDir, "-l", logFile, "-w",
    "-o", `-k ${socketDir} -p ${port} -c listen_addresses='' -c fsync=off -c full_page_writes=off`,
    "start",
  ]);

  sql(`drop database if exists ${dbName}`);
  sql(`create database ${dbName}`);

  console.log("==> applying supabase bootstrap");
  psqlFile(join(root, "scripts", "supabase-bootstrap.sql"));

  const migrationsDir = join(root, "supabase", "migrations");
  const migrations = readdirSync(migrationsDir).filter((file) => file.endsWith(".sql")).sort();
  for (const migration of migrations) {
    console.log(`==> migration ${migration}`);
    psqlFile(join(migrationsDir, migration));
  }

  console.log("==> seed");
  psqlFile(join(root, "supabase", "seed.sql"));

  console.log("==> pgTAP");
  const prove = spawnSync(
    "pg_prove",
    ["-h", socketDir, "-p", port, "-U", "postgres", "-d", dbName, "--ext", ".sql", "-r", join(root, "supabase", "tests")],
    { stdio: "inherit" },
  );

  if (prove.status !== 0) {
    console.error("pgTAP suite failed");
    process.exitCode = 1;
  } else {
    console.log("pgTAP suite passed");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (keep) {
    console.log(`postgres left running on socket ${socketDir} (port ${port})`);
  } else {
    stopServer();
    rmSync(socketDir, { recursive: true, force: true });
  }
}
