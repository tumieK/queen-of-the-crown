// Seeds categories, demo products (with generated artwork), testimonials, settings and the first admin.
// Usage: npm run db:seed            (skips catalogue if products already exist)
//        npm run db:seed -- --fresh (wipes catalogue/orders first — development only!)
import { existsSync } from "node:fs";
import { PrismaClient, type HairTexture } from "@prisma/client";
import { hash } from "@node-rs/argon2";
import { productArt } from "./art";
import { storage } from "../src/server/storage";

if (existsSync(".env") && typeof process.loadEnvFile === "function") process.loadEnvFile(".env");
const prisma = new PrismaClient();

const CATEGORIES = [
  { name: "Straight Hair", slug: "straight-hair", description: "Sleek, silky and effortlessly glamorous." },
  { name: "Body Wave", slug: "body-wave", description: "Soft, voluminous S-waves with natural movement." },
  { name: "Deep Wave", slug: "deep-wave", description: "Defined, luscious waves that hold their pattern." },
  { name: "Water Wave", slug: "water-wave", description: "Wet-look ripples, beach-ready and bold." },
  { name: "Curly Hair", slug: "curly-hair", description: "Bouncy curls full of life and volume." },
  { name: "Wigs", slug: "wigs", description: "Ready-to-wear HD lace and glueless wigs." },
  { name: "Closures & Frontals", slug: "closures-frontals", description: "HD and transparent lace for a flawless hairline." },
  { name: "Hair Bundles", slug: "hair-bundles", description: "Bundle deals for full, luxurious installs." },
];

type Seed = {
  name: string; category: string; texture: HairTexture; origin: string; short: string; description: string;
  lengths: number[]; base: number; step: number; featured?: boolean; best?: boolean; tone?: "black" | "brown" | "blonde";
  colour?: string; bundleSize?: number; stock?: (len: number, i: number) => number; compareAt?: boolean;
};

const HAIR_TYPE = "100% Virgin Human Hair";
const care = "\n\nCare: wash with sulphate-free shampoo, condition generously and air-dry where possible. Use heat protectant when styling. With proper care, your hair will last 12+ months.";

const PRODUCTS: Seed[] = [
  { name: "Royal Silk Straight Bundle", category: "straight-hair", texture: "STRAIGHT", origin: "Brazilian", lengths: [12, 14, 16, 18, 20, 22, 24, 26], base: 950, step: 110, featured: true, best: true,
    short: "Bone-straight Brazilian virgin hair with a mirror-like sheen.", description: "Our signature straight bundle: single-donor Brazilian virgin hair, double-weft sewn for minimal shedding. Can be coloured, curled and straightened like your own hair." },
  { name: "Bone Straight 13x4 HD Lace Wig", category: "wigs", texture: "STRAIGHT", origin: "Vietnamese", lengths: [18, 22, 26, 30], base: 3800, step: 450, featured: true, compareAt: true,
    short: "Pre-plucked HD lace frontal wig, 180% density.", description: "A melt-into-skin HD lace frontal with a pre-plucked hairline and bleached knots. 180% density, adjustable straps and combs for a secure, glueless-ready fit." },
  { name: "Crown Body Wave Bundle", category: "body-wave", texture: "BODY_WAVE", origin: "Peruvian", lengths: [12, 14, 16, 18, 20, 22, 24, 26, 28], base: 1050, step: 120, best: true, featured: true,
    short: "Voluminous Peruvian body wave that holds its pattern.", description: "Soft, bouncy body wave from Peruvian virgin hair. Light, full-bodied and tangle-free — the perfect everyday luxury." },
  { name: "Body Wave 5x5 Glueless Closure Wig", category: "wigs", texture: "BODY_WAVE", origin: "Brazilian", lengths: [16, 20, 24], base: 3200, step: 400, best: true,
    short: "Wear-and-go glueless wig with a 5x5 HD closure.", description: "Designed for queens on the move: a glueless cap, 5x5 HD closure and pre-cut lace mean you can install in minutes." },
  { name: "Duchess Deep Wave Bundle", category: "deep-wave", texture: "DEEP_WAVE", origin: "Indian", lengths: [12, 14, 16, 18, 20, 22, 24], base: 1150, step: 120, featured: true,
    short: "Defined deep waves with exceptional bounce.", description: "Raw Indian deep wave hair with a rich, defined pattern that revives beautifully with water and a leave-in conditioner." },
  { name: "Deep Wave 13x4 HD Frontal", category: "closures-frontals", texture: "DEEP_WAVE", origin: "Indian", lengths: [14, 16, 18, 20], base: 1600, step: 150,
    short: "Ear-to-ear HD lace frontal, pre-plucked.", description: "13x4 ear-to-ear HD lace frontal with natural baby hairs, ready to match your Duchess Deep Wave bundles." },
  { name: "Riviera Water Wave Bundle", category: "water-wave", texture: "WATER_WAVE", origin: "Brazilian", lengths: [14, 16, 18, 20, 22, 24, 26], base: 1100, step: 120, best: true,
    short: "Wet-and-wavy ripples with a natural lustre.", description: "Effortless, beachy water wave texture. Wear it wet for defined ripples or brush it out for glamorous volume." },
  { name: "Water Wave Glueless Wig", category: "wigs", texture: "WATER_WAVE", origin: "Brazilian", lengths: [18, 22, 26], base: 3500, step: 420,
    short: "Glueless 6x4 lace wig in a lush water wave.", description: "Pre-styled water wave glueless wig with a breathable cap and a 6x4 HD lace closure for a natural parting space." },
  { name: "Empress Kinky Curly Bundle", category: "curly-hair", texture: "KINKY_CURLY", origin: "Mongolian", lengths: [12, 14, 16, 18, 20, 22], base: 1250, step: 130, featured: true,
    short: "Coily texture that blends beautifully with natural hair.", description: "Tight, springy kinky curls that blend seamlessly with natural 4a–4c hair. Perfect for leave-outs and natural-looking installs." },
  { name: "Bouncy Curl Bob Wig", category: "wigs", texture: "CURLY", origin: "Brazilian", lengths: [10, 12, 14], base: 2400, step: 250, best: true, tone: "brown", colour: "Chestnut Brown",
    short: "A playful curly bob in rich chestnut brown.", description: "Our best-selling curly bob in a warm chestnut shade. Lightweight, breathable and pre-styled for instant glam." },
  { name: "HD Lace 5x5 Closure — Straight", category: "closures-frontals", texture: "STRAIGHT", origin: "Brazilian", lengths: [12, 14, 16, 18, 20], base: 1250, step: 100,
    short: "Invisible HD lace closure with free parting.", description: "A 5x5 HD lace closure with a natural density hairline that disappears on every skin tone. Free part — style it middle or side." },
  { name: "Signature 3-Bundle Deal — Body Wave", category: "hair-bundles", texture: "BODY_WAVE", origin: "Peruvian", lengths: [14, 16, 18, 20, 22, 24], base: 2850, step: 330, bundleSize: 3, featured: true, compareAt: true,
    short: "Three matching body wave bundles for a full install.", description: "Everything you need for a full, voluminous sew-in: three matching Crown Body Wave bundles of the same length." },
  { name: "Queen's 4-Bundle Deal — Straight", category: "hair-bundles", texture: "STRAIGHT", origin: "Brazilian", lengths: [16, 18, 20, 22, 24, 26], base: 3600, step: 400, bundleSize: 4, compareAt: true,
    short: "Four bundles of Royal Silk Straight for maximum fullness.", description: "For the queen who wants it long, full and flowing. Four matching Royal Silk Straight bundles." },
  { name: "Loose Wave Bundle", category: "hair-bundles", texture: "LOOSE_WAVE", origin: "Malaysian", lengths: [14, 16, 18, 20, 22], base: 1050, step: 110,
    short: "Relaxed, glamorous loose waves.", description: "A softer cousin of the deep wave — loose, red-carpet waves with a silky Malaysian finish." },
  { name: "Kinky Straight Bundle", category: "hair-bundles", texture: "KINKY_STRAIGHT", origin: "Brazilian", lengths: [12, 14, 16, 18, 20], base: 1150, step: 120, stock: (_l, i) => (i === 0 ? 0 : i === 1 ? 2 : 7),
    short: "Blow-out texture that mirrors relaxed natural hair.", description: "Yaki-inspired kinky straight texture that looks like a fresh silk press on natural hair." },
  { name: "Honey Blonde 613 Straight Bundle", category: "straight-hair", texture: "STRAIGHT", origin: "Brazilian", lengths: [14, 16, 18, 20, 22, 24], base: 1350, step: 140, tone: "blonde", colour: "613 Honey Blonde",
    short: "Pre-lightened 613 blonde, ready to tone or wear.", description: "Pre-lightened to a clean 613 honey blonde so you can wear it as is or tone it to your perfect shade." },
];

async function main() {
  const fresh = process.argv.includes("--fresh");
  if (fresh) {
    if (process.env.NODE_ENV === "production") throw new Error("--fresh is not allowed in production");
    console.log("Wiping catalogue, orders and content…");
    await prisma.$transaction([
      prisma.inventoryMovement.deleteMany(), prisma.orderItem.deleteMany(), prisma.orderNote.deleteMany(), prisma.orderStatusHistory.deleteMany(),
      prisma.paymentTransaction.deleteMany(), prisma.order.deleteMany(), prisma.productImage.deleteMany(), prisma.productVariant.deleteMany(),
      prisma.product.deleteMany(), prisma.category.deleteMany(), prisma.testimonial.deleteMany(),
    ]);
  }

  await prisma.storeSettings.upsert({
    where: { id: "store" }, update: {},
    create: { id: "store", contactEmail: "hello@queenofthecrown.co.za", contactPhone: "+27 00 000 0000", instagramUrl: "https://www.instagram.com/", tiktokUrl: "https://www.tiktok.com/", facebookUrl: "https://www.facebook.com/" },
  });

  // First admin from environment variables (never hard-coded).
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    if (adminPassword.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters");
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!existing) {
      await prisma.user.create({ data: { email: adminEmail, name: process.env.ADMIN_NAME || "Store Owner", role: "ADMIN", emailVerifiedAt: new Date(), passwordHash: await hash(adminPassword, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 }) } });
      console.log(`Created admin ${adminEmail}`);
    } else console.log(`Admin ${adminEmail} already exists — unchanged`);
  } else console.warn("ADMIN_EMAIL / ADMIN_PASSWORD not set — no admin created. Use `npm run admin:create`.");

  if ((await prisma.product.count()) > 0) {
    console.log("Products already exist — skipping catalogue seed (use --fresh in development to reset).");
    return;
  }

  const cats = new Map<string, string>();
  for (const [i, c] of CATEGORIES.entries()) {
    const row = await prisma.category.upsert({ where: { slug: c.slug }, update: {}, create: { ...c, sortOrder: i } });
    cats.set(c.slug, row.id);
  }

  const store = storage();
  for (const [pi, p] of PRODUCTS.entries()) {
    const slug = p.name.toLowerCase().replace(/[—–]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const skuBase = p.name.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 5);
    const variants = p.lengths.map((len, i) => {
      const price = (p.base + p.step * i) * 100;
      const stock = p.stock ? p.stock(len, i) : 4 + ((pi * 7 + i * 3) % 14);
      return {
        sku: `QOC-${skuBase}-${len}${p.bundleSize ? `-B${p.bundleSize}` : ""}`,
        lengthInches: len, colour: p.colour ?? "Natural Black (1B)", bundleSize: p.bundleSize ?? null,
        priceCents: price, compareAtPriceCents: p.compareAt ? Math.round((price * 1.18) / 1000) * 1000 : null,
        stockOnHand: stock, lowStockThreshold: 3, sortOrder: i,
      };
    });
    const product = await prisma.product.create({
      data: {
        name: p.name, slug, shortDescription: p.short, description: p.description + care, categoryId: cats.get(p.category)!, texture: p.texture,
        origin: p.origin, hairType: HAIR_TYPE, status: "ACTIVE", isFeatured: !!p.featured, isBestSeller: !!p.best,
        priceFromCents: Math.min(...variants.map((v) => v.priceCents)),
        seoDescription: `${p.short} Shop ${p.name} in South Africa from Queen of the Crown.`.slice(0, 165),
        createdAt: new Date(Date.now() - (PRODUCTS.length - pi) * 36 * 3600_000),
        variants: { create: variants },
      },
      include: { variants: true },
    });
    for (const v of product.variants) {
      if (v.stockOnHand > 0) await prisma.inventoryMovement.create({ data: { variantId: v.id, reason: "INITIAL_STOCK", onHandDelta: v.stockOnHand, onHandAfter: v.stockOnHand, reservedAfter: 0, note: "Seed data" } });
    }
    for (let k = 0; k < 3; k++) {
      const buf = await productArt(p.texture, k, pi + 1, p.tone ?? "black");
      const stored = await store.put(buf, { folder: "products", contentType: "image/webp", extension: "webp" });
      await prisma.productImage.create({ data: { productId: product.id, url: stored.url, storageKey: stored.key, alt: `${p.name} — view ${k + 1}`, width: 1200, height: 1500, sortOrder: k } });
    }
    console.log(`  ✓ ${p.name}`);
  }

  // Category cover images (re-use generated art)
  for (const [i, c] of CATEGORIES.entries()) {
    const tex: HairTexture = (["STRAIGHT", "BODY_WAVE", "DEEP_WAVE", "WATER_WAVE", "CURLY", "BODY_WAVE", "STRAIGHT", "LOOSE_WAVE"] as HairTexture[])[i];
    const stored = await store.put(await productArt(tex, 2, 40 + i), { folder: "categories", contentType: "image/webp", extension: "webp" });
    await prisma.category.update({ where: { slug: c.slug }, data: { imageUrl: stored.url } });
  }

  await prisma.testimonial.createMany({
    data: [
      { author: "Lerato M.", location: "Johannesburg", quote: "The Royal Silk Straight is everything. Zero shedding after three months and it still looks brand new. I feel like royalty every single day.", rating: 5, sortOrder: 0 },
      { author: "Ayanda K.", location: "Durban", quote: "My water wave wig arrived beautifully packaged and the lace melted perfectly. I've had compliments everywhere I go!", rating: 5, sortOrder: 1 },
      { author: "Naledi S.", location: "Cape Town", quote: "Finally a hair brand that feels luxurious from start to finish. The team confirmed my order within an hour.", rating: 5, sortOrder: 2 },
      { author: "Thandi P.", location: "Pretoria", quote: "The deep wave holds its curl pattern even after washing. Worth every cent — I'm already planning my next order.", rating: 5, sortOrder: 3 },
      { author: "Zinhle N.", location: "Bloemfontein", quote: "Bouncy Curl Bob is my new signature look. Lightweight and so easy to style.", rating: 5, sortOrder: 4 },
      { author: "Palesa D.", location: "Gqeberha", quote: "Quality you can feel. The 3-bundle deal gave me the fullest install I've ever had.", rating: 4, sortOrder: 5 },
    ],
  });
  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
