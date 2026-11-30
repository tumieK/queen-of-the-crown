import "server-only";
import { prisma } from "../db";
import { randomToken } from "../auth/crypto";
import { emailSchema } from "@/lib/validation";
import { UserFacingError } from "./errors";

export async function subscribe(email: string): Promise<void> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) throw new UserFacingError("Please enter a valid email address.");
  await prisma.newsletterSubscriber.upsert({
    where: { email: parsed.data },
    update: { unsubscribedAt: null },
    create: { email: parsed.data, unsubscribeToken: randomToken(24) },
  });
}

export async function unsubscribe(token: string): Promise<boolean> {
  if (!token || token.length > 100) return false;
  const res = await prisma.newsletterSubscriber.updateMany({ where: { unsubscribeToken: token }, data: { unsubscribedAt: new Date() } });
  return res.count > 0;
}
