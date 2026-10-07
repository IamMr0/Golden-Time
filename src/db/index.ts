// Drizzle client. No `server-only` import here so the seed script can use it
// from plain Node; app code reaches the database only through server files.
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const globalForDb = globalThis as unknown as { pgClient?: ReturnType<typeof postgres> };

function createClient() {
  const url = process.env.DATABASE_URL;
  // postgres.js connects lazily, so a missing URL only fails on the first query.
  // `next build` never queries the database (e.g. inside the Docker build), so only warn at runtime.
  if (!url && process.env.NEXT_PHASE !== 'phase-production-build') {
    console.warn('DATABASE_URL is not set. Copy .env.example to .env.');
  }
  return postgres(url ?? 'postgres://golden:golden@localhost:5433/golden_time', { max: 10 });
}

// Reuse one connection pool across hot reloads in development.
const client = globalForDb.pgClient ?? createClient();
if (process.env.NODE_ENV !== 'production') globalForDb.pgClient = client;

export const db = drizzle(client, { schema });
export type Db = typeof db;
export { schema };
