const SHOULDER =
  'flex h-13 w-28 items-start justify-center border-4 border-ink bg-[#b8b8cc] pt-1 text-sm leading-none font-bold shadow-[inset_0_4px_0_#e0e0ec] sm:w-44';

/**
 * A landscape handheld console with the page on its screen. On a phone the controls move below
 * the screen. The buttons are drawn on and do nothing.
 */
export function Handheld({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-2 sm:p-6">
      <div className="w-full max-w-md md:max-w-5xl">
        <div aria-hidden className="-mb-4 flex justify-between px-6 md:px-10">
          <span className={`${SHOULDER} rounded-tl-[2.5rem] rounded-tr-lg`}>L</span>
          <span className={`${SHOULDER} rounded-tl-lg rounded-tr-[2.5rem]`}>R</span>
        </div>
        <div className="relative grid grid-cols-2 items-center gap-y-5 rounded-[2.5rem] border-4 border-ink bg-[#6a60c8] p-3 pb-6 shadow-[inset_0_8px_0_#8c84e0,inset_0_-10px_0_#4a42a0,0_10px_0_rgb(40_40_72/0.3)] md:grid-cols-[9rem_minmax(0,1fr)_9rem] md:gap-x-5 md:rounded-[6rem_6rem_9rem_9rem] md:p-8 md:pb-10">
          <div className="col-span-2 rounded-2xl border-4 border-ink bg-[#20202c] p-2.5 pb-0 md:col-span-1 md:col-start-2 md:row-start-1 md:px-5 md:pt-5">
            <div className="gb-scene flex min-h-80 flex-col items-center justify-center gap-5 rounded-sm px-3 py-6 [&>p]:text-balance text-center md:min-h-96 md:px-6">
              {children}
            </div>
            <p
              aria-hidden
              className="flex h-9 items-center justify-center gap-3 text-sm text-[#c8c8dc]"
            >
              <span className="size-2 rounded-full bg-[#60e880]" />
              Friends included
            </p>
          </div>

          <div
            aria-hidden
            className="flex flex-col items-center gap-6 md:col-start-1 md:row-start-1 md:gap-12"
          >
            <div className="relative size-28 rounded-full bg-[#5a50b4]">
              <span className="absolute inset-y-3 left-10 w-8 rounded-md border-2 border-ink bg-[#d0d0dc]" />
              <span className="absolute inset-x-3 top-10 h-8 rounded-md border-2 border-ink bg-[#d0d0dc]" />
              <span className="absolute top-[2.625rem] left-[2.625rem] size-7 bg-[#d0d0dc]" />
              <span className="absolute top-12 left-12 size-4 rounded-full bg-[#b0b0c4]" />
            </div>
            <div className="flex gap-4 md:flex-col md:self-end">
              <span className="size-5 rounded-full border-2 border-ink bg-[#d0d0dc]" />
              <span className="size-5 rounded-full border-2 border-ink bg-[#d0d0dc]" />
            </div>
          </div>

          <div
            aria-hidden
            className="flex flex-col items-center gap-6 md:col-start-3 md:row-start-1 md:gap-12"
          >
            <div className="flex h-28 items-center gap-3 font-bold text-ink">
              <span className="mt-10 flex size-13 items-center justify-center rounded-full border-2 border-ink bg-[#d0d0dc] shadow-[inset_0_-5px_0_#a8a8bc]">
                B
              </span>
              <span className="mb-10 flex size-13 items-center justify-center rounded-full border-2 border-ink bg-[#d0d0dc] shadow-[inset_0_-5px_0_#a8a8bc]">
                A
              </span>
            </div>
            <div className="flex -rotate-20 gap-1.5">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className="h-9 w-1.5 rounded-full bg-[#40388c]" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
