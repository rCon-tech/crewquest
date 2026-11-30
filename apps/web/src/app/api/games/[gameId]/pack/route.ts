import { findPack } from '@/lib/packs';

export async function GET(_req: Request, ctx: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await ctx.params;
  const pack = await findPack(gameId);
  if (!pack) return Response.json({ error: 'not found' }, { status: 404 });
  return Response.json(pack, { headers: { 'cache-control': 'private, max-age=60' } });
}
