import { beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma, resetDb, createUser, createProductWithStock } from "../helpers/db";
import { processUpload, ImageValidationError } from "@/server/storage/image-processing";
import { addProductImages, replaceProductImage, deleteProductImage } from "@/server/services/products";
import { LOCAL_UPLOAD_ROOT } from "@/server/storage/local";
import { rateLimit } from "@/server/auth/rate-limit";
import { getProductBySlug } from "@/server/services/catalog";

beforeEach(resetDb);

const jpeg = (w = 800, h = 1000) => sharp({ create: { width: w, height: h, channels: 3, background: "#b98c6a" } }).jpeg().toBuffer();

describe("image upload security", () => {
  it("accepts JPEG/PNG/WebP and re-encodes to resized WebP", async () => {
    for (const buf of [await jpeg(3000, 3000), await sharp(await jpeg()).png().toBuffer(), await sharp(await jpeg()).webp().toBuffer()]) {
      const out = await processUpload(buf);
      expect(out.contentType).toBe("image/webp");
      expect((await sharp(out.data).metadata()).format).toBe("webp");
      expect(Math.max(out.width, out.height)).toBeLessThanOrEqual(1800);
    }
  });
  it("strips EXIF/GPS metadata", async () => {
    const withExif = await sharp(await jpeg()).withExif({ IFD0: { Copyright: "secret-location-data" } }).jpeg().toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const out = await processUpload(withExif);
    expect((await sharp(out.data).metadata()).exif).toBeUndefined();
  });
  it("rejects disguised, malicious, unsupported and oversized files", async () => {
    const cases: Buffer[] = [
      Buffer.from("<?php system($_GET['c']); ?>"), // script renamed to .jpg
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect width="300" height="300"/></svg>'), // SVG (XSS vector)
      await sharp(await jpeg()).gif().toBuffer(), // GIF not allowed
      Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("not really a jpeg at all, just bytes".repeat(10))]), // fake magic bytes
      await jpeg(100, 100), // too small
      Buffer.alloc(9 * 1024 * 1024, 0xff), // > 8MB
      Buffer.alloc(0),
    ];
    for (const c of cases) await expect(processUpload(c)).rejects.toBeInstanceOf(ImageValidationError);
  });
  it("admin can upload, replace and delete product images; files land in storage and storefront updates", async () => {
    const admin = await createUser("ADMIN");
    const { product } = await createProductWithStock(3);
    const [img] = await addProductImages(admin, product.id, [{ name: "a.jpg", buffer: await jpeg() }]);
    expect(img.url).toMatch(/^\/media\/products\/[A-Za-z0-9_-]+\.webp$/);
    const file = path.join(LOCAL_UPLOAD_ROOT, img.storageKey);
    expect((await sharp(await readFile(file)).metadata()).format).toBe("webp");
    expect((await getProductBySlug(product.slug))!.images).toHaveLength(1);

    const replaced = await replaceProductImage(admin, img.id, { name: "b.png", buffer: await sharp(await jpeg()).png().toBuffer() });
    expect(replaced.storageKey).not.toBe(img.storageKey);
    await expect(readFile(file)).rejects.toThrow(); // old file removed

    await deleteProductImage(admin, img.id);
    expect(await prisma.productImage.count()).toBe(0);
  });
  it("rejects a bad file in a batch with a friendly message", async () => {
    const admin = await createUser("ADMIN");
    const { product } = await createProductWithStock(3);
    await expect(addProductImages(admin, product.id, [{ name: "evil.jpg", buffer: Buffer.from("MZ\x90\x00 executable") }])).rejects.toThrow(/evil.jpg: Only JPEG, PNG and WebP/);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit then blocks within the window", async () => {
    const results = [];
    for (let i = 0; i < 7; i++) results.push((await rateLimit("test:key", 5, 60)).allowed);
    expect(results).toEqual([true, true, true, true, true, false, false]);
    expect((await rateLimit("test:other", 5, 60)).allowed).toBe(true);
  });
  it("is atomic under concurrency", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => rateLimit("test:burst", 5, 60)));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
  });
  it("resets after the window expires", async () => {
    for (let i = 0; i < 6; i++) await rateLimit("test:win", 5, 60);
    await prisma.rateLimitBucket.update({ where: { key: "test:win" }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await rateLimit("test:win", 5, 60)).allowed).toBe(true);
  });
});
