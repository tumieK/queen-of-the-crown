/** Subtle animated film grain — gives flat screens a tactile, photographic "real world" texture. */
export function Grain() {
  const svg = encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='1'/></svg>`);
  return <div aria-hidden="true" className="grain pointer-events-none fixed -inset-[50%] z-[150] opacity-[0.07] mix-blend-multiply" style={{ backgroundImage: `url("data:image/svg+xml,${svg}")` }} />;
}
