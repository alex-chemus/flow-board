import "dotenv/config";

export const TEST_DATABASE_NAME = "flow_board_e2e";

function databaseUrl(): URL {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error(
      "DATABASE_URL is not set. Add it to .env before running end-to-end tests.",
    );
  }
  return new URL(raw);
}

export function testDatabaseUrl(): string {
  const url = databaseUrl();
  url.pathname = `/${TEST_DATABASE_NAME}`;
  return url.toString();
}

export function maintenanceDatabaseUrl(): string {
  const url = databaseUrl();
  url.pathname = "/postgres";
  return url.toString();
}
