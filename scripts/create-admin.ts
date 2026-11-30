// Create or promote an administrator account.
// Usage: ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='long-secret' npm run admin:create [-- --role=STAFF]
import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

if (existsSync(".env") && typeof process.loadEnvFile === "function") process.loadEnvFile(".env");
const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const role = process.argv.includes("--role=STAFF") ? "STAFF" : "ADMIN";
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD");
  if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) throw new Error("Password must be 12+ characters with letters and numbers");
  const passwordHash = await hash(password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 });
  const user = await prisma.user.upsert({
    where: { email },
    update: { role, passwordHash, disabledAt: null, failedLoginCount: 0, lockedUntil: null },
    create: { email, role, passwordHash, name: process.env.ADMIN_NAME || "Store Owner", emailVerifiedAt: new Date() },
  });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  console.log(`${role} account ready: ${email}`);
}
main().catch((e) => { console.error(e.message); process.exit(1); }).finally(() => prisma.$disconnect());
