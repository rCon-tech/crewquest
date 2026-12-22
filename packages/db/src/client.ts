import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

export type Db = ReturnType<typeof makeDb>;

function makeDb(url: string) {
  return drizzle(neon(url), { schema });
}

let cached: Db | undefined;

/**
 * The database, from DATABASE_URL. Vercel's Neon integration sets it for every environment, so
 * no connection string is ever pasted by hand.
 */
export function db(): Db {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set. Connect Neon in the Vercel project.');
  cached = makeDb(url);
  return cached;
}

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
