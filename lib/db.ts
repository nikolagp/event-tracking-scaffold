import { Pool } from "pg";

// Singleton pool — reused across API route invocations (important in
// serverless/Next.js so we don't exhaust Postgres connections).
declare global {
  // eslint-disable-next-line no-var
  var _pgPool: Pool | undefined;
}

export const db =
  global._pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
  });

if (process.env.NODE_ENV !== "production") {
  global._pgPool = db;
}
