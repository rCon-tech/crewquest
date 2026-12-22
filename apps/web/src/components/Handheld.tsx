/** A handheld console with the page on its screen. The buttons are drawn on and do nothing. */
export function Handheld({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-fern p-3 sm:p-6">
      <div className="w-full max-w-lg rounded-3xl rounded-br-[5rem] border-4 border-ink bg-[#c9c6ba] p-3 shadow-[inset_-8px_-8px_0_#a3a094,inset_8px_8px_0_#e4e1d6] sm:p-6">
        <div className="rounded-xl rounded-br-[2.5rem] bg-[#4a4c5b] p-3 pt-0 sm:px-6 sm:pb-6">
          <div aria-hidden className="flex h-9 items-center gap-3">
            <span className="size-2.5 rounded-full bg-[#c2264b]" />
            <span className="h-1 flex-1 bg-[#8c2f5f]" />
            <span className="font-display text-[8px] text-[#c9c6ba]">FRIENDS INCLUDED</span>
            <span className="h-1 flex-1 bg-[#8c2f5f]" />
          </div>
          <div className="flex min-h-80 flex-col items-center justify-center gap-6 border-4 border-ink bg-lcd px-3 py-8 text-center sm:px-5">
            {children}
          </div>
        </div>
        <div aria-hidden className="flex items-center justify-between px-3 pt-6 pb-4 sm:px-6">
          <div className="relative size-24">
            <span className="absolute inset-y-0 left-8 w-8 rounded-sm bg-[#2b2c33]" />
            <span className="absolute inset-x-0 top-8 h-8 rounded-sm bg-[#2b2c33]" />
            <span className="absolute top-10 left-10 size-4 rounded-full bg-[#1c1d22]" />
          </div>
          <div className="flex -rotate-25 gap-4">
            <span className="size-12 rounded-full bg-[#8c2f5f] shadow-[inset_-4px_-4px_0_#671f44]" />
            <span className="size-12 rounded-full bg-[#8c2f5f] shadow-[inset_-4px_-4px_0_#671f44]" />
          </div>
        </div>
        <div aria-hidden className="flex justify-center gap-4 pb-3">
          <span className="h-3 w-12 -rotate-25 rounded-full bg-[#77756c]" />
          <span className="h-3 w-12 -rotate-25 rounded-full bg-[#77756c]" />
        </div>
      </div>
    </main>
  );
}
