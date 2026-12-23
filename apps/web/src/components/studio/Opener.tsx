/** The heading of a panel that opens, with the menu arrow that turns when it does. */
export function Opener({ children }: { children: React.ReactNode }) {
  return (
    <summary className="flex items-center gap-3 text-xl leading-tight font-bold">
      <span aria-hidden className="gb-cursor" />
      {children}
    </summary>
  );
}
