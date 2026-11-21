import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import "dotenv/config";
import pg from "pg";

const TEST_DATABASE_NAME = "flow_board_e2e";
const KEPT_USERS = ["deleted_user", "admin"];

function databaseUrl() {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error("DATABASE_URL is not set. Add it to .env before running end-to-end tests.");
  }
  return new URL(raw);
}

function testDatabaseUrl() {
  const url = databaseUrl();
  url.pathname = `/${TEST_DATABASE_NAME}`;
  return url.toString();
}

function maintenanceDatabaseUrl() {
  const url = databaseUrl();
  url.pathname = "/postgres";
  return url.toString();
}

function commandEnv() {
  return { ...process.env, DATABASE_URL: testDatabaseUrl() };
}

function run(command, args) {
  execFileSync(command, args, {
    env: commandEnv(),
    stdio: "inherit",
    shell: true,
  });
}

export default async function globalSetup() {
  if (!process.env.AUTH_SECRET) {
    throw new Error("AUTH_SECRET is not set. Add it to .env before running end-to-end tests.");
  }

  const { Client } = pg;
  const maintenance = new Client({ connectionString: maintenanceDatabaseUrl() });
  try {
    await maintenance.connect();
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Postgres is not reachable. Start it with docker compose up -d before end-to-end tests. ${reason}`,
    );
  }

  const existing = await maintenance.query("SELECT 1 FROM pg_database WHERE datname = $1", [
    TEST_DATABASE_NAME,
  ]);
  if (existing.rowCount === 0) {
    await maintenance.query(`CREATE DATABASE ${TEST_DATABASE_NAME}`);
  }
  await maintenance.end();

  run("npx", ["drizzle-kit", "migrate"]);
  run("npx", ["tsx", "db/seed.ts"]);

  const database = new Client({ connectionString: testDatabaseUrl() });
  await database.connect();
  try {
    await database.query("TRUNCATE TABLE board CASCADE");
    await database.query(`DELETE FROM "user" WHERE username <> ALL ($1::text[])`, [KEPT_USERS]);
    const users = await database.query(`SELECT username FROM "user" ORDER BY username`);
    const names = users.rows.map((row) => row.username);
    const expected = [...KEPT_USERS].sort();
    if (names.join(",") !== expected.join(",")) {
      throw new Error(
        `Test database users must be ${expected.join(" and ")}, found ${names.join(", ") || "none"}.`,
      );
    }
  } finally {
    await database.end();
  }
}

const invokedDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  globalSetup().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
