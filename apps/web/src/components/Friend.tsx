/** One letter a pixel: outline, hair, skin, top, trousers. */
const PIXELS = [
  '...oooooo...',
  '..ohhhhhho..',
  '.ohhhhhhhho.',
  '.ohhsssshho.',
  '.ohsossosho.',
  '.oossssssoo.',
  '..osssssso..',
  '..oottttoo..',
  '.otttttttto.',
  '.osttttttso.',
  '.oottttttoo.',
  '..oppppppo..',
  '..oppooppo..',
  '..ooo..ooo..',
];

/** A small invented character for the title screen. Never drawn from a real person. */
export function Friend({ hair, skin, top }: { hair: string; skin: string; top: string }) {
  const fill: Record<string, string> = {
    o: '#282848',
    h: hair,
    s: skin,
    t: top,
    p: '#485088',
  };
  return (
    <svg viewBox="0 0 12 14" width={60} height={70} shapeRendering="crispEdges">
      {PIXELS.flatMap((row, y) =>
        [...row].map((c, x) =>
          fill[c] ? (
            <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill={fill[c]} />
          ) : null,
        ),
      )}
    </svg>
  );
}
