import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import { schema } from '../src';

/** A real, empty Postgres in memory with every migration applied. */
export async function memoryDb() {
  const db = drizzle(new PGlite(), { schema });
  const folder = fileURLToPath(new URL('../migrations', import.meta.url));
  await migrate(db, { migrationsFolder: folder });
  return db;
}
