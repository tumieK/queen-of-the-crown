// End-to-end tests: builds the app, starts it in production mode against an isolated
// database, and drives real browsers (desktop + phones + tablet) with Playwright.
// Usage: npm run test:e2e        (requires PostgreSQL; uses database "qotc_e2e")
import { spawn, execSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const sharp = require("sharp");

const PORT = 3100;
const BASE = `http://localhost:${PORT}`;
const DB = process.env.E2E_DATABASE_URL || "postgresql://qotc:qotc_dev_pw@localhost:5432/qotc_e2e?schema=public";
if (!/e2e/.test(DB)) throw new Error("E2E database name must contain 'e2e'");
const SHOTS = path.resolve("tests/e2e/screenshots");
const UPLOADS = path.join(os.tmpdir(), "qotc-e2e-uploads");
const ADMIN = { email: "e2e-admin@example.com", password: "E2e-Admin-Pass-2026" };
const env = {
  ...process.env, DATABASE_URL: DB, APP_URL: BASE, SESSION_SECRET: "e2e-secret-0123456789abcdef0123456789abcdef",
  STORAGE_DRIVER: "local", UPLOAD_DIR: UPLOADS, EMAIL_DRIVER: "console", E2E_EMAIL_LOG: "1",
  ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password, ADMIN_NAME: "E2E Owner", NEXT_TELEMETRY_DISABLED: "1",
};

let server, serverLog = "";
const results = [];
async function step(name, fn) {
  const t = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); console.log(`  ✓ ${name}`); }
  catch (e) { results.push({ name, ok: false, error: e.message }); console.log(`  ✗ ${name}\n      ${e.message.split("\n")[0]}`); }
}

async function portInUse() { try { await fetch(BASE + "/robots.txt"); return true; } catch { return false; } }
async function startServer() {
  if (await portInUse()) throw new Error(`Port ${PORT} is already in use — stop the other server first`);
  serverLog = "";
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { env: { ...env, NODE_ENV: "production" }, stdio: ["ignore", "pipe", "pipe"], detached: true });
  server.stdout.on("data", (d) => (serverLog += d));
  server.stderr.on("data", (d) => (serverLog += d));
  await waitFor(async () => server.exitCode !== null || (await fetch(BASE + "/robots.txt")).ok, 60_000);
  if (server.exitCode !== null) throw new Error("Server exited during startup:\n" + serverLog.slice(-2000));
}
async function stopServer() {
  if (server.exitCode !== null) return;
  const exited = new Promise((r) => server.once("exit", r));
  try { process.kill(-server.pid, "SIGTERM"); } catch { /* already gone */ }
  await Promise.race([exited, new Promise((r) => setTimeout(r, 8000))]);
  try { process.kill(-server.pid, "SIGKILL"); } catch { /* already gone */ }
}
async function waitFor(fn, ms) { const end = Date.now() + ms; while (Date.now() < end) { try { if (await fn()) return; } catch {} await new Promise((r) => setTimeout(r, 400)); } throw new Error("timeout"); }

async function checkout(page, email = "e2e.buyer@example.com") {
  await page.goto(BASE + "/checkout", { waitUntil: "networkidle" });
  for (const [k, v] of [["fullName", "Ayanda Khumalo"], ["email", email], ["phone", "0831234567"], ["addressLine1", "5 Marine Parade"], ["suburb", "Umhlanga"], ["city", "Durban"], ["postalCode", "4319"]]) await page.fill("#" + k, v);
  await page.selectOption("#province", "KWAZULU_NATAL");
  await page.check("input[name=acceptTerms]");
  await page.getByRole("button", { name: /Submit order request/ }).click();
  await page.waitForURL(/\/order\/confirmation/, { timeout: 30_000 });
  const ref = (await page.locator("p.font-mono").first().textContent()).trim();
  assert.match(ref, /^QOC-\d{6}-[0-9A-Z]{6}$/);
  return ref;
}

async function noHorizontalOverflow(page) {
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(o <= 1, `page overflows horizontally by ${o}px`);
}

(async () => {
  console.log("Preparing isolated E2E database & build…");
  try { execSync(`psql "${DB.replace(/\/qotc_e2e.*/, "/postgres")}" -c "CREATE DATABASE qotc_e2e"`, { stdio: "ignore" }); } catch { /* exists */ }
  rmSync(UPLOADS, { recursive: true, force: true }); mkdirSync(UPLOADS, { recursive: true }); mkdirSync(SHOTS, { recursive: true });
  execSync("npx prisma migrate deploy", { env, stdio: "ignore" });
  execSync("npx tsx --conditions=react-server prisma/seed.ts --fresh", { env: { ...env, NODE_ENV: "development" }, stdio: "ignore" });
  execSync(`psql "${DB.split("?")[0]}" -c 'TRUNCATE "Order", "OrderItem", "Session", "AuthToken", "RateLimitBucket" CASCADE; DELETE FROM "User" WHERE role = $$CUSTOMER$$;'`, { stdio: "ignore" });
  if (!process.env.E2E_SKIP_BUILD) execSync("npx next build", { env: { ...env, NODE_ENV: "production" }, stdio: "inherit" });
  await startServer();
  const browser = await chromium.launch();
  const desk = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  const page = await desk.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  let orderRef;

  console.log("\nSecurity");
  await step("security headers (CSP nonce, HSTS, frame, nosniff, no x-powered-by)", async () => {
    const r = await fetch(BASE + "/");
    const csp = r.headers.get("content-security-policy");
    assert.match(csp, /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    assert.match(csp, /frame-ancestors 'none'/);
    assert.equal(r.headers.get("x-frame-options"), "DENY");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    assert.ok(r.headers.get("strict-transport-security"));
    assert.equal(r.headers.get("x-powered-by"), null);
  });
  await step("unauthorised users cannot reach the admin dashboard", async () => {
    for (const p of ["/admin", "/admin/orders", "/admin/products/new", "/admin/settings"]) {
      await page.goto(BASE + p);
      assert.equal(new URL(page.url()).pathname, "/admin/login", p);
    }
    const r = await fetch(BASE + "/admin/newsletter-export", { redirect: "manual" });
    assert.ok([302, 303, 307, 403].includes(r.status));
  });
  await step("forged session cookie is rejected", async () => {
    await desk.addCookies([{ name: "__Host-qotc_session", value: "x".repeat(43), domain: "localhost", path: "/", secure: true, httpOnly: true, sameSite: "Lax" }]);
    await page.goto(BASE + "/admin");
    assert.equal(new URL(page.url()).pathname, "/admin/login");
    await desk.clearCookies();
  });
  await step("cross-origin API POST is blocked (CSRF)", async () => {
    const r = await fetch(BASE + "/api/cart/validate", { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: '{"items":[]}' });
    assert.equal(r.status, 403);
  });
  await step("media route blocks path traversal", async () => {
    for (const p of ["/media/..%2F..%2F.env", "/media/products/..%2F..%2Fpackage.json", "/media/products/x.php"]) assert.equal((await fetch(BASE + p)).status, 404, p);
  });

  console.log("\nStorefront");
  await step("homepage renders hero, categories, products", async () => {
    await page.goto(BASE + "/", { waitUntil: "networkidle" });
    assert.ok(await page.getByRole("heading", { level: 1 }).isVisible());
    assert.ok((await page.locator("article").count()) >= 4);
    await page.screenshot({ path: `${SHOTS}/desktop-home.png` });
  });
  await step("catalogue filters by category, texture, price and search", async () => {
    await page.goto(BASE + "/shop?category=wigs", { waitUntil: "networkidle" });
    const wigNames = await page.locator("article h3").allTextContents();
    assert.ok(wigNames.length >= 1 && wigNames.every((n) => /Wig/i.test(n)), wigNames.join(","));
    await page.goto(BASE + "/shop?texture=DEEP_WAVE", { waitUntil: "networkidle" });
    assert.ok((await page.locator("article h3").allTextContents()).every((n) => /Deep Wave/i.test(n)));
    await page.goto(BASE + "/shop?q=honey", { waitUntil: "networkidle" });
    assert.equal(await page.locator("article").count(), 1);
    await page.goto(BASE + "/shop?sort=price-asc", { waitUntil: "networkidle" });
    assert.ok(await page.locator("article").count() > 0);
  });
  await step("cannot add more than available stock (2 left)", async () => {
    await page.goto(BASE + "/products/kinky-straight-bundle", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^14"/ }).click();
    await page.getByRole("button", { name: "Increase quantity" }).first().click();
    assert.ok(await page.getByRole("button", { name: "Increase quantity" }).first().isDisabled(), "+ should disable at 2");
    await page.getByRole("button", { name: "Add to bag" }).click();
    await page.keyboard.press("Escape");
    assert.ok(await page.getByRole("button", { name: "Maximum in bag" }).isVisible());
    await page.getByRole("button", { name: /^12"/ }).click();
    assert.ok(await page.getByRole("button", { name: "Out of stock", exact: true }).isDisabled());
  });
  await step("tampered cart quantity is corrected by the server", async () => {
    await page.evaluate(() => { const c = JSON.parse(localStorage.getItem("qotc_cart_v1")); c[0].quantity = 9; c[0].maxAvailable = 99; localStorage.setItem("qotc_cart_v1", JSON.stringify(c)); });
    await page.goto(BASE + "/cart", { waitUntil: "networkidle" });
    await page.getByText(/Only 2 available/).waitFor({ timeout: 10_000 });
    await page.waitForTimeout(500);
    const qty = await page.evaluate(() => JSON.parse(localStorage.getItem("qotc_cart_v1"))[0].quantity);
    assert.equal(qty, 2);
  });
  await step("cart quantity update & remove recalculates totals", async () => {
    await page.goto(BASE + "/products/crown-body-wave-bundle", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Add to bag" }).click();
    await page.keyboard.press("Escape");
    await page.goto(BASE + "/cart", { waitUntil: "networkidle" });
    const before = await page.locator("aside dl").textContent();
    await page.getByRole("button", { name: "Decrease quantity" }).first().click();
    await page.waitForTimeout(1200);
    const after = await page.locator("aside dl").textContent();
    assert.notEqual(before, after);
    await page.screenshot({ path: `${SHOTS}/desktop-cart.png` });
  });
  await step("guest checkout submits order, shows reference, clears bag", async () => {
    orderRef = await checkout(page);
    assert.ok(await page.getByText(/no payment has been made/i).isVisible());
    assert.equal(await page.evaluate(() => localStorage.getItem("qotc_cart_v1")), "[]");
    await page.screenshot({ path: `${SHOTS}/desktop-confirmation.png` });
  });
  await step("order tracking by reference + email (and wrong email rejected)", async () => {
    await page.goto(BASE + "/track", { waitUntil: "networkidle" });
    await page.fill("#reference", orderRef); await page.fill("#email", "someone.else@example.com");
    await page.getByRole("button", { name: "Track" }).click();
    await page.getByText(/couldn't find an order/).waitFor();
    assert.equal(await page.inputValue("#reference"), orderRef, "form values must survive a failed lookup");
    await page.fill("#email", "e2e.buyer@example.com");
    await page.getByRole("button", { name: "Track" }).click();
    await page.getByRole("heading", { name: "Pending confirmation" }).waitFor();
  });

  await step("checkout validation error keeps the customer's details", async () => {
    await page.goto(BASE + "/products/crown-body-wave-bundle", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Add to bag" }).click(); await page.keyboard.press("Escape");
    await page.goto(BASE + "/checkout", { waitUntil: "networkidle" });
    for (const [k, v] of [["fullName", "Kept Name"], ["email", "kept@example.com"], ["phone", "12"], ["addressLine1", "9 Kept St"], ["suburb", "Kept"], ["city", "Kept City"], ["postalCode", "4319"]]) await page.fill("#" + k, v);
    await page.selectOption("#province", "GAUTENG"); await page.check("input[name=acceptTerms]");
    await page.getByRole("button", { name: /Submit order request/ }).click();
    await page.getByText("Enter a valid South African phone number").waitFor();
    assert.equal(await page.inputValue("#addressLine1"), "9 Kept St");
    assert.equal(await page.inputValue("#fullName"), "Kept Name");
  });

  console.log("\nCustomer accounts");
  const cust = { email: `e2e.queen.${Date.now()}@example.com`, password: "Royal-Velvet-2026" };
  await step("customer registration & login & logout", async () => {
    await page.goto(BASE + "/register", { waitUntil: "networkidle" });
    await page.fill("#name", "Palesa Dube"); await page.fill("#email", cust.email);
    await page.fill("#password", cust.password); await page.fill("#confirmPassword", cust.password);
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL(/\/account/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL(BASE + "/");
    await page.goto(BASE + "/login"); await page.fill("#email", cust.email); await page.fill("#password", cust.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/account/);
  });
  await step("customers are denied the admin dashboard", async () => {
    await page.goto(BASE + "/admin");
    assert.match(page.url(), /\/admin\/login\?denied=1/);
  });
  await step("password reset via emailed single-use link", async () => {
    await page.goto(BASE + "/account"); await page.getByRole("button", { name: "Sign out" }).click();
    await page.goto(BASE + "/forgot-password"); await page.fill("#email", cust.email);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await page.getByText(/If an account exists/).waitFor();
    await waitFor(async () => /reset-password\?token=/.test(serverLog), 10_000);
    const link = serverLog.match(/https?:\/\/[^\s]+\/reset-password\?token=[A-Za-z0-9_-]+/g).pop();
    await page.goto(link); await page.fill("#password", "Brand-New-Crown-77"); await page.fill("#confirmPassword", "Brand-New-Crown-77");
    await page.getByRole("button", { name: "Update password" }).click();
    await page.waitForURL(/\/login\?reset=1/, { timeout: 15_000 }).catch(async (e) => { throw new Error(`${e.message.split("\n")[0]} | at ${page.url()} | page says: ${(await page.locator("[role=alert]").allTextContents()).join(" / ")}`); });
    await page.fill("#email", cust.email); await page.fill("#password", cust.password); await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByText(/Incorrect email or password/).waitFor();
    await page.fill("#password", "Brand-New-Crown-77"); await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/account/);
    await page.goto(link); await page.fill("#password", "Another-Pass-88"); await page.fill("#confirmPassword", "Another-Pass-88");
    await page.getByRole("button", { name: "Update password" }).click();
    await page.getByText(/invalid or has expired/).waitFor();
    await page.goto(BASE + "/account"); await page.getByRole("button", { name: "Sign out" }).click();
  });
  await step("forgot-password response is identical for unknown emails", async () => {
    await page.goto(BASE + "/forgot-password"); await page.fill("#email", "nobody.here@example.com");
    await page.getByRole("button", { name: "Send reset link" }).click();
    await page.getByText(/If an account exists/).waitFor();
  });

  console.log("\nAdministration");
  const admin = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  admin.on("pageerror", (e) => pageErrors.push(e.message));
  let newProductUrl;
  await step("administrator login", async () => {
    await admin.goto(BASE + "/admin/login"); await admin.fill("#email", ADMIN.email); await admin.fill("#password", ADMIN.password);
    await admin.getByRole("button", { name: "Sign in" }).click(); await admin.waitForURL(BASE + "/admin");
    assert.ok(await admin.getByText("Pending confirmation").first().isVisible());
    await admin.screenshot({ path: `${SHOTS}/admin-dashboard.png`, fullPage: true });
  });
  await step("add product with variants and images", async () => {
    const img = await sharp({ create: { width: 900, height: 1100, channels: 3, background: "#4a2a1d" } }).jpeg().toBuffer();
    await admin.goto(BASE + "/admin/products/new", { waitUntil: "networkidle" });
    await admin.locator('label:has-text("Product name") input').fill("E2E Velvet Curl Bundle");
    await admin.locator('label:has-text("Full description") textarea').fill("Created by the automated end-to-end test.");
    await admin.locator('label:has-text("Category") select').selectOption({ label: "Curly Hair" });
    await admin.locator('label:has-text("Hair texture") select').selectOption("CURLY");
    await admin.locator('label:has-text("Status") select').selectOption("ACTIVE");
    await admin.locator('label:has-text("SKU") input').first().fill("E2E-VCB-16");
    await admin.locator('label:has-text("Price (R)") input').first().fill("1450");
    await admin.locator('label:has-text("Initial stock") input').first().fill("6");
    await admin.setInputFiles("input[name=images]", [{ name: "front.jpg", mimeType: "image/jpeg", buffer: img }, { name: "back.jpg", mimeType: "image/jpeg", buffer: img }]);
    await admin.getByRole("button", { name: "Create product" }).click();
    await admin.waitForURL(/\/admin\/products\/[a-z0-9]+\?created=1/, { timeout: 30_000 });
    newProductUrl = admin.url();
    assert.equal(await admin.locator("li img").count(), 2);
  });
  await step("rejects a non-image upload", async () => {
    await admin.setInputFiles("input[name=images]", [{ name: "shell.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<?php echo 1; ?>") }]);
    await admin.getByRole("button", { name: "Save changes" }).click();
    await admin.getByText(/Only JPEG, PNG and WebP/).waitFor({ timeout: 15_000 });
  });
  await step("replace an image", async () => {
    await admin.goto(newProductUrl, { waitUntil: "networkidle" });
    const before = await admin.locator("li img").first().getAttribute("src");
    const img2 = await sharp({ create: { width: 900, height: 1100, channels: 3, background: "#c6a26b" } }).png().toBuffer();
    await admin.locator('input[name="image"]').first().setInputFiles({ name: "new.png", mimeType: "image/png", buffer: img2 });
    await waitFor(async () => (await admin.locator("li img").first().getAttribute("src")) !== before, 15_000);
  });
  await step("update price & stock → storefront reflects immediately", async () => {
    await admin.goto(newProductUrl, { waitUntil: "networkidle" });
    await admin.locator('label:has-text("Price (R)") input').first().fill("1399.50");
    await admin.locator('label:has-text("Stock on hand") input').first().fill("9");
    await admin.getByRole("button", { name: "Save changes" }).click();
    await admin.getByText(/Product saved/).waitFor();
    await page.goto(BASE + "/products/e2e-velvet-curl-bundle", { waitUntil: "networkidle" });
    assert.ok(await page.getByText("R1 399.50").first().isVisible());
    await page.goto(BASE + "/shop?q=velvet", { waitUntil: "networkidle" });
    assert.equal(await page.locator("article").count(), 1);
  });
  await step("inventory restock creates a ledger entry", async () => {
    await admin.goto(BASE + "/admin/inventory?q=E2E-VCB", { waitUntil: "networkidle" });
    await admin.getByRole("button", { name: "Adjust" }).first().click();
    await admin.selectOption('select[name="type"]', "RESTOCK");
    await admin.fill('input[name="quantity"]', "5");
    await admin.getByRole("button", { name: "Save" }).click();
    await admin.getByText(/14 on hand/).waitFor();
    await admin.reload(); assert.ok(await admin.getByText("Restock").first().isVisible());
  });
  await step("update order status → customer tracking reflects it", async () => {
    await admin.goto(BASE + `/admin/orders?q=${orderRef}`, { waitUntil: "networkidle" });
    await admin.getByRole("link", { name: orderRef }).click();
    await admin.selectOption('select[name="status"]', "CONFIRMED");
    await admin.fill('input[name="note"]', "Thank you! We will WhatsApp you payment details.");
    await admin.getByRole("button", { name: "Update order" }).click();
    await admin.getByText("Order updated.").waitFor();
    await page.goto(BASE + "/track"); await page.fill("#reference", orderRef); await page.fill("#email", "e2e.buyer@example.com");
    await page.getByRole("button", { name: "Track" }).click();
    await page.getByRole("heading", { name: "Confirmed" }).waitFor();
    assert.ok(await page.getByText(/WhatsApp you payment/).isVisible());
  });
  await step("archive product hides it from the storefront", async () => {
    await admin.goto(newProductUrl, { waitUntil: "networkidle" });
    await admin.getByRole("button", { name: "Archive" }).click();
    await admin.getByRole("button", { name: "Restore as draft" }).waitFor();
    const r = await fetch(BASE + "/products/e2e-velvet-curl-bundle");
    assert.equal(r.status, 404);
  });

  console.log("\nMobile & tablet");
  for (const [label, dev] of [["iPhone 13", devices["iPhone 13"]], ["Pixel 7", devices["Pixel 7"]], ["iPad Mini", devices["iPad Mini"]]]) {
    await step(`${label}: no horizontal overflow; menu, product, checkout usable`, async () => {
      const ctx = await browser.newContext({ ...dev });
      const m = await ctx.newPage();
      m.on("pageerror", (e) => pageErrors.push(e.message));
      for (const p of ["/", "/shop", "/products/riviera-water-wave-bundle", "/checkout", "/track", "/login"]) {
        await m.goto(BASE + p, { waitUntil: "networkidle" });
        await noHorizontalOverflow(m);
      }
      const slug = label.replace(/\s/g, "-").toLowerCase();
      await m.goto(BASE + "/", { waitUntil: "networkidle" });
      await m.screenshot({ path: `${SHOTS}/${slug}-home.png` });
      if (dev.viewport.width < 1024) {
        await m.getByRole("button", { name: "Open menu" }).click();
        await m.getByRole("dialog", { name: "Menu" }).waitFor();
        await m.waitForTimeout(600);
        await m.screenshot({ path: `${SHOTS}/${slug}-menu.png` });
        await m.getByRole("button", { name: "Close menu" }).click();
      }
      await m.goto(BASE + "/products/riviera-water-wave-bundle", { waitUntil: "networkidle" });
      await m.getByRole("button", { name: "Add to bag" }).click();
      await m.getByRole("dialog", { name: "Shopping bag" }).waitFor();
      await m.screenshot({ path: `${SHOTS}/${slug}-bag.png` });
      await ctx.close();
    });
  }

  console.log("\nPersistence");
  await step("data persists after restarting the application", async () => {
    await stopServer();
    await startServer();
    const ctx = await browser.newContext();
    const p2 = await ctx.newPage();
    await p2.goto(BASE + "/track"); await p2.fill("#reference", orderRef); await p2.fill("#email", "e2e.buyer@example.com");
    await p2.getByRole("button", { name: "Track" }).click();
    await p2.getByRole("heading", { name: "Confirmed" }).waitFor();
    await p2.goto(BASE + "/admin"); assert.match(p2.url(), /admin\/login/);
    await ctx.close();
  });
  await step("no uncaught browser errors during the run", async () => assert.deepEqual(pageErrors, []));

  await browser.close();
  await stopServer();
  const failed = results.filter((r) => !r.ok);
  console.log(`\nE2E: ${results.length - failed.length}/${results.length} passed. Screenshots: ${SHOTS}`);
  process.exit(failed.length ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  if (server) server.kill();
  process.exit(1);
});
