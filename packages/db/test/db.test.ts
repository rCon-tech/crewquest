import { PGlite } from '@electric-sql/pglite';
import demo from '@crewquest/pack-schema/fixtures/thursday-lot.pack.json';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { allConsented, hashToken, newConsentToken, newGameId, publishedPack, schema } from '../src';

const db = drizzle(new PGlite(), { schema });

beforeAll(async () => {
  await migrate(db, { migrationsFolder: fileURLToPath(new URL('../migrations', import.meta.url)) });
});

async function organiser() {
  const [o] = await db
    .insert(schema.organisers)
    .values({ clerkUserId: `user_${newGameId()}`, email: 'organiser@example.com' })
    .returning();
  return o;
}

describe('migrations', () => {
  it('apply cleanly to an empty database', async () => {
    const o = await organiser();
    expect(o.id).toMatch(/[0-9a-f-]{36}/);
  });
});

describe('published packs', () => {
  it('are served only once the game is ready, and only if they validate', async () => {
    const o = await organiser();
    const id = newGameId();
    await db
      .insert(schema.games)
      .values({ id, organiserId: o.id, title: 'T', groupName: 'G', pack: demo });
    expect(await publishedPack(db, id)).toBeNull();
    await db.update(schema.games).set({ status: 'ready' });
    expect((await publishedPack(db, id))?.cast).toHaveLength(8);
    const broken = newGameId();
    await db.insert(schema.games).values({
      id: broken,
      organiserId: o.id,
      title: 'T',
      groupName: 'G',
      status: 'ready',
      pack: { meta: {} },
    });
    expect(await publishedPack(db, broken)).toBeNull();
  });
});

describe('consent', () => {
  it('blocks generation until every friend has approved', async () => {
    const o = await organiser();
    const id = newGameId();
    await db.insert(schema.games).values({ id, organiserId: o.id, title: 'T', groupName: 'G' });
    expect(await allConsented(db, id)).toBe(false);
    const a = newConsentToken();
    const b = newConsentToken();
    await db.insert(schema.friends).values([
      { gameId: id, displayName: 'A', consentTokenHash: a.hash, consentStatus: 'approved' },
      { gameId: id, displayName: 'B', consentTokenHash: b.hash },
    ]);
    expect(await allConsented(db, id)).toBe(false);
    await db.update(schema.friends).set({ consentStatus: 'approved' });
    expect(await allConsented(db, id)).toBe(true);
  });

  it('stores only a hash of the magic-link token', () => {
    const { token, hash } = newConsentToken();
    expect(hash).toBe(hashToken(token));
    expect(hash).not.toContain(token);
    expect(token.length).toBeGreaterThanOrEqual(32);
  });
});

describe('game ids', () => {
  it('are long, lower-case and unique', () => {
    const ids = new Set(Array.from({ length: 1000 }, newGameId));
    expect(ids.size).toBe(1000);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]{22}$/);
  });
});
