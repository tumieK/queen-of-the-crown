import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "../db";
import { hashToken, randomToken } from "./crypto";

export const CUSTOMER_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const STAFF_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours for admin/staff
const TOUCH_INTERVAL_MS = 15 * 60 * 1000;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  emailVerified: boolean;
}

export function ttlForRole(role: Role): number {
  return role === "CUSTOMER" ? CUSTOMER_SESSION_TTL_MS : STAFF_SESSION_TTL_MS;
}

/** Creates a brand-new session (session fixation safe: always a fresh random token). */
export async function createSession(userId: string, role: Role, userAgent?: string | null) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + ttlForRole(role));
  await prisma.session.create({ data: { tokenHash: hashToken(token), userId, expiresAt, userAgent: userAgent ?? null } });
  return { token, expiresAt };
}

/** Validates a raw cookie token. Returns null if missing, expired or the user is disabled. */
export async function validateSessionToken(token: string | undefined | null): Promise<SessionUser | null> {
  if (!token || token.length < 20 || token.length > 100) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { select: { id: true, email: true, name: true, role: true, emailVerifiedAt: true, disabledAt: true } } },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now() || session.user.disabledAt) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  if (Date.now() - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    // Sliding expiration for customers only; staff sessions have a hard 8h cap.
    const data: { lastSeenAt: Date; expiresAt?: Date } = { lastSeenAt: new Date() };
    if (session.user.role === "CUSTOMER") data.expiresAt = new Date(Date.now() + CUSTOMER_SESSION_TTL_MS);
    await prisma.session.update({ where: { id: session.id }, data }).catch(() => undefined);
  }
  const u = session.user;
  return { id: u.id, email: u.email, name: u.name, role: u.role, emailVerified: !!u.emailVerifiedAt };
}

export async function deleteSessionByToken(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

/** Invalidate every session for a user (password reset, account disabled, role change). */
export async function deleteAllSessionsForUser(userId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { userId } });
}
