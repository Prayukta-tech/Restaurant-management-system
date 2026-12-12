import { createDbConnection } from './index.js';

export async function runMigrations(options) {
  const conn = await createDbConnection(options);
  try {
    await conn.runMigrations();
    console.log(`PostgreSQL migrations applied (${conn.dialect}).`);
  } finally {
    await conn.close();
  }
}

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  runMigrations().catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}
