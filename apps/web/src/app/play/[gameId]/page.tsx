import { Game } from '@/components/Game';

export default async function PlayPage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  return <Game gameId={gameId} />;
}
