// Generates abstract, on-brand product artwork (flowing hair strands) as WebP.
// Used only by the seed so the demo store looks complete before real photos are uploaded.
import sharp from "sharp";
import type { HairTexture } from "@prisma/client";

const BACKGROUNDS = [
  ["#f6ede4", "#e8cfc6"], // ivory → blush
  ["#efe2cf", "#d8b98a"], // cream → champagne
  ["#1a1216", "#3b1d2a"], // onyx → plum
  ["#f3e6e3", "#cfa39c"], // rose
];

const WAVE: Record<HairTexture, { amp: number; period: number; jitter: number }> = {
  STRAIGHT: { amp: 4, period: 900, jitter: 0 },
  KINKY_STRAIGHT: { amp: 6, period: 40, jitter: 3 },
  BODY_WAVE: { amp: 46, period: 320, jitter: 0 },
  LOOSE_WAVE: { amp: 38, period: 260, jitter: 0 },
  DEEP_WAVE: { amp: 26, period: 120, jitter: 0 },
  WATER_WAVE: { amp: 18, period: 80, jitter: 6 },
  CURLY: { amp: 22, period: 56, jitter: 4 },
  KINKY_CURLY: { amp: 16, period: 34, jitter: 6 },
};

function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export async function productArt(texture: HairTexture, variant: number, seed: number, hairTone: "black" | "brown" | "blonde" = "black"): Promise<Buffer> {
  const W = 1200, H = 1500;
  const rand = rng(seed * 31 + variant * 7);
  const [bg1, bg2] = BACKGROUNDS[(seed + variant) % BACKGROUNDS.length];
  const dark = bg1 === "#1a1216";
  const tones = dark
    ? { black: ["#6b5446", "#a7896c", "#3d2c26"], brown: ["#8a5a3a", "#c08a5e", "#5a3a25"], blonde: ["#d9b77a", "#f6e7c4", "#b48a4e"] }[hairTone]
    : { black: ["#0d0a0b", "#2a1d1a", "#4b392e"], brown: ["#2b1a12", "#5a3a25", "#9a6b45"], blonde: ["#b48a4e", "#e2c48f", "#c9a36a"] }[hairTone];
  const w = WAVE[texture];
  const strands: string[] = [];
  const count = 150;
  const left = 360, right = 840;
  for (let i = 0; i < count; i++) {
    const x0 = left + ((right - left) * i) / count + (rand() - 0.5) * 12;
    const phase = rand() * Math.PI * 2 * (texture === "STRAIGHT" ? 0.1 : 1);
    const pts: string[] = [];
    for (let y = 250; y <= 1400; y += 8) {
      const spread = ((y - 250) / 1150) * (x0 - 600) * 0.55; // hair falls and fans out
      const x = x0 + spread + Math.sin((y / w.period) * Math.PI * 2 + phase) * w.amp * (0.6 + (y / 1500)) + (rand() - 0.5) * w.jitter;
      pts.push(`${x.toFixed(1)},${y}`);
    }
    const tone = tones[i % 3];
    const width = 2.5 + rand() * 4.5;
    const opacity = 0.5 + rand() * 0.5;
    if (i % 4 === 0) strands.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="${tone}" stroke-width="${(width * 4).toFixed(1)}" stroke-linecap="round" opacity="0.18" filter="url(#soft)"/>`);
    strands.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="${tone}" stroke-width="${width.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity.toFixed(2)}"/>`);
  }
  // gold sheen highlights
  const sheen: string[] = [];
  for (let i = 0; i < 18; i++) {
    const x0 = 400 + rand() * 400;
    const pts: string[] = [];
    for (let y = 300; y <= 1150; y += 10) {
      const x = x0 + Math.sin((y / w.period) * Math.PI * 2 + i) * w.amp * 0.9;
      pts.push(`${x.toFixed(1)},${y}`);
    }
    sheen.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="url(#gold)" stroke-width="2.2" opacity="0.6"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.35" r="0.6"><stop offset="0" stop-color="#ffffff" stop-opacity="${dark ? 0.08 : 0.55}"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="6"/></filter>
    <linearGradient id="band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dca8"/><stop offset="0.45" stop-color="#c6a26b"/><stop offset="1" stop-color="#7d5f2f"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dca8"/><stop offset="0.5" stop-color="#c6a26b"/><stop offset="1" stop-color="#8a6a35"/></linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect width="100%" height="100%" fill="url(#glow)"/>
  <ellipse cx="600" cy="760" rx="420" ry="620" fill="#ffffff" opacity="${dark ? 0.05 : 0.18}" filter="url(#soft)"/>
  ${strands.join("\n")}
  ${sheen.join("\n")}
  <rect x="340" y="222" width="520" height="64" rx="10" fill="url(#band)"/>
  <rect x="340" y="222" width="520" height="64" rx="10" fill="none" stroke="#f6e7c4" stroke-opacity="0.6" stroke-width="2"/>
  <g transform="translate(600 140)" fill="none" stroke="url(#gold)" stroke-width="5" stroke-linejoin="round">
    <path d="M-60 30 L-48 -22 L-22 8 L0 -34 L22 8 L48 -22 L60 30 Z"/>
    <line x1="-60" y1="44" x2="60" y2="44"/>
  </g>
  <rect x="40" y="40" width="${W - 80}" height="${H - 80}" fill="none" stroke="${dark ? "#c6a26b" : "#ffffff"}" stroke-opacity="0.45" stroke-width="2"/>
</svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 84 }).toBuffer();
}
