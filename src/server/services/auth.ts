import "server-only";
import { Prisma, type AuthTokenType } from "@prisma/client";
import { prisma } from "../db";
import { env } from "../env";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "../auth/password";
import { hashToken, randomToken } from "../auth/crypto";
import { deleteAllSessionsForUser } from "../auth/session-store";
import { isStaffRole } from "../auth/rbac";
import { audit } from "./audit";
import { UserFacingError } from "./errors";
import { sendEmail } from "../email";
import { passwordResetEmail, verifyEmailEmail } from "../email/templates";
import { loginSchema, registerSchema, resetPasswordSchema, passwordSchema } from "@/lib/validation";

export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;
const RESET_TTL_MS = 30 * 60 * 1000;
const VERIFY_TTL_MS = 48 * 60 * 60 * 1000;

export const GENERIC_LOGIN_ERROR = "Incorrect email or password, or too many attempts. Please try again later.";
export const GENERIC_RESET_MESSAGE = "If an account exists for that email, we've sent a password reset link. Please check your inbox.";

async function issueToken(userId: string, type: AuthTokenType, ttlMs: number): Promise<string> {
  const token = randomToken(32);
  await prisma.$transaction([
    prisma.authToken.deleteMany({ where: { userId, type, usedAt: null } }), // only the latest token is valid
    prisma.authToken.create({ data: { userId, type, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + ttlMs) } }),
  ]);
  return token;
}

async function consumeToken(token: string, type: AuthTokenType) {
  if (!token || token.length > 200) return null;
  return prisma.$transaction(async (tx) => {
    const row = await tx.authToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!row || row.type !== type || row.usedAt || row.expiresAt.getTime() < Date.now()) return null;
    const res = await tx.authToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    return res.count === 1 ? row : null;
  });
}

export async function registerCustomer(input: unknown) {
  const d = registerSchema.parse(input);
  try {
    const user = await prisma.user.create({
      data: { email: d.email, name: d.name, phone: d.phone || null, passwordHash: await hashPassword(d.password), role: "CUSTOMER" },
    });
    await sendVerificationEmail(user.id);
    // Link earlier guest orders placed with this email so they appear in the account.
    await prisma.order.updateMany({ where: { userId: null, customerEmail: d.email }, data: { userId: user.id } });
    return user;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new UserFacingError("We couldn't create an account with these details. If you already have an account, please sign in or reset your password.");
    }
    throw err;
  }
}

export async function sendVerificationEmail(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || user.emailVerifiedAt) return;
  const token = await issueToken(user.id, "EMAIL_VERIFICATION", VERIFY_TTL_MS);
  const m = verifyEmailEmail(user.name, `${env().APP_URL}/verify-email?token=${token}`);
  await sendEmail({ to: user.email, ...m });
}

export async function verifyEmail(token: string): Promise<boolean> {
  const row = await consumeToken(token, "EMAIL_VERIFICATION");
  if (!row) return false;
  await prisma.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } });
  return true;
}

/**
 * Verifies credentials with account lockout. Always returns the same generic
 * error for unknown email / wrong password / locked / disabled accounts.
 */
export async function authenticate(input: unknown, opts: { staffOnly?: boolean } = {}) {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: GENERIC_LOGIN_ERROR };
  const { email, password } = parsed.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    await verifyAgainstDummy(password);
    return { ok: false as const, error: GENERIC_LOGIN_ERROR };
  }
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    await verifyAgainstDummy(password);
    return { ok: false as const, error: GENERIC_LOGIN_ERROR };
  }
  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    const failed = user.failedLoginCount + 1;
    await prisma.user.update({
      where: { id: user.id },
      data: failed >= MAX_FAILED_LOGINS ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCKOUT_MINUTES * 60_000) } : { failedLoginCount: failed },
    });
    if (failed >= MAX_FAILED_LOGINS && isStaffRole(user.role)) {
      await audit(prisma, { actorId: user.id, action: "auth.lockout", entityType: "User", entityId: user.id });
    }
    return { ok: false as const, error: GENERIC_LOGIN_ERROR };
  }
  if (user.disabledAt) return { ok: false as const, error: GENERIC_LOGIN_ERROR };
  if (opts.staffOnly && !isStaffRole(user.role)) return { ok: false as const, error: GENERIC_LOGIN_ERROR };
  await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
  if (isStaffRole(user.role)) await audit(prisma, { actorId: user.id, action: "auth.staff_login", entityType: "User", entityId: user.id });
  return { ok: true as const, user: { id: user.id, role: user.role, name: user.name } };
}

/** Same response whether or not the account exists (prevents enumeration). */
export async function requestPasswordReset(email: string): Promise<void> {
  const normalized = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized } });
  if (!user || user.disabledAt) return;
  const token = await issueToken(user.id, "PASSWORD_RESET", RESET_TTL_MS);
  const m = passwordResetEmail(user.name, `${env().APP_URL}/reset-password?token=${token}`);
  await sendEmail({ to: user.email, ...m });
}

export async function resetPassword(input: unknown): Promise<{ ok: boolean; error?: string }> {
  const d = resetPasswordSchema.parse(input);
  const row = await consumeToken(d.token, "PASSWORD_RESET");
  if (!row) return { ok: false, error: "This reset link is invalid or has expired. Please request a new one." };
  await prisma.user.update({
    where: { id: row.userId },
    data: { passwordHash: await hashPassword(d.password), failedLoginCount: 0, lockedUntil: null, emailVerifiedAt: new Date() },
  });
  await deleteAllSessionsForUser(row.userId); // log out everywhere
  await prisma.authToken.deleteMany({ where: { userId: row.userId, type: "PASSWORD_RESET" } });
  await audit(prisma, { actorId: row.userId, action: "auth.password_reset", entityType: "User", entityId: row.userId });
  return { ok: true };
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await verifyPassword(user.passwordHash, currentPassword))) throw new UserFacingError("Your current password is incorrect.", { currentPassword: "Incorrect password" });
  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) throw new UserFacingError(parsed.error.issues[0].message, { newPassword: parsed.error.issues[0].message });
  await prisma.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(newPassword) } });
  await deleteAllSessionsForUser(userId);
  await audit(prisma, { actorId: userId, action: "auth.password_change", entityType: "User", entityId: userId });
}
