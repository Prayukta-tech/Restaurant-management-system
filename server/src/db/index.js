import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import pg from 'pg';
import * as schema from './schema.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultPgDataDir = path.resolve(__dirname, '..', '..', 'data', 'pgdata');
const migrationsFolder = path.resolve(__dirname, '..', '..', 'drizzle');

/**
 * Creates a Drizzle PostgreSQL client.
 * Uses external PostgreSQL when DATABASE_URL is configured; otherwise runs
 * embedded PostgreSQL via PGlite so the project works zero-config out of the box.
 */
export async function createDbConnection({ databaseUrl = process.env.DATABASE_URL, dataDir = defaultPgDataDir } = {}) {
  if (databaseUrl) {
    const needsSsl =
      /render\.com|neon\.tech|supabase\.co|sslmode=require/i.test(databaseUrl);
    const pool = new pg.Pool({
      connectionString: databaseUrl,
      ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    const db = drizzlePg(pool, { schema });
    return {
      db,
      dialect: 'postgres',
      runMigrations: () => migratePg(db, { migrationsFolder }),
      close: () => pool.end(),
    };
  }

  if (dataDir !== 'memory://') {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const client = dataDir === 'memory://' ? new PGlite() : new PGlite(dataDir);
  const db = drizzlePglite(client, { schema });

  return {
    db,
    dialect: 'pglite',
    runMigrations: () => migratePglite(db, { migrationsFolder }),
    close: () => client.close(),
  };
}
