/** Oversized slow marquee of textures — runs like a shop-window ribbon. Static under reduced motion. */
export function BigMarquee({ words }: { words: string[] }) {
  const row = [...words, ...words];
  return (
    <div className="overflow-hidden border-y border-sand bg-ivory py-6" aria-hidden="true">
      <div className="flex w-max animate-marquee gap-12 whitespace-nowrap motion-reduce:animate-none">
        {[...row, ...row].map((w, i) => (
          <span key={i} className="flex items-center gap-12 font-display text-5xl italic text-onyx/85 sm:text-7xl">
            {w}<span className="text-2xl not-italic text-gold">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
