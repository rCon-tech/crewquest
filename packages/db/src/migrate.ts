import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { migrate } from 'drizzle-orm/neon-http/migrator';
import { fileURLToPath } from 'node:url';

/**
 * Applies pending migrations. Runs before every Vercel build. Without DATABASE_URL (local builds,
 * CI) it does nothing, so a build never needs a database.
 */
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) {
  console.log('migrate: no DATABASE_URL, skipping');
} else {
  const folder = fileURLToPath(new URL('../migrations', import.meta.url));
  await migrate(drizzle(neon(url)), { migrationsFolder: folder });
  console.log('migrate: up to date');
}
