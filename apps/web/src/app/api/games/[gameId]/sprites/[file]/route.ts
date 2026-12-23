import { parsePack } from '@crewquest/pack-schema';
import { findPack } from '@/lib/packs';
import { readSprite } from '@/lib/photo-store';

/** A friend's cut-out photo, for as long as a live game uses it. */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ gameId: string; file: string }> },
) {
  const { gameId, file } = await ctx.params;
  const parsed = parsePack(await findPack(gameId));
  const used = parsed.ok && parsed.pack.cast.some((c) => c.sprite?.photo === file);
  const bytes = used ? await readSprite(gameId, file) : null;
  if (!bytes) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'image/webp',
      // Kept on the player's own device only, and not for long, so taking a game offline works.
      'Cache-Control': 'private, max-age=600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
