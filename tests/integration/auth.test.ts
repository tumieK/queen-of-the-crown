import { beforeEach, describe, expect, it } from "vitest";
import { prisma, resetDb, createUser } from "../helpers/db";
import { registerCustomer, authenticate, requestPasswordReset, resetPassword, changePassword, verifyEmail, sendVerificationEmail, MAX_FAILED_LOGINS, GENERIC_LOGIN_ERROR } from "@/server/services/auth";
import { createSession, validateSessionToken, deleteSessionByToken } from "@/server/auth/session-store";
import { hashToken, randomToken } from "@/server/auth/crypto";
import { setCustomerDisabled } from "@/server/services/customers";

beforeEach(resetDb);

const reg = (email = "lerato@example.com", password = "Velvet-crown-2026") => registerCustomer({ name: "Lerato M", email, phone: "", password, confirmPassword: password });

/** Issue a reset token the same way the service does, but capture the raw value for the test. */
async function issueResetToken(userId: string) {
  const token = randomToken(32);
  await prisma.authToken.create({ data: { userId, type: "PASSWORD_RESET", tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 30 * 60_000) } });
  return token;
}

describe("registration & password storage", () => {
  it("hashes passwords with Argon2id and never stores plain text", async () => {
    const u = await reg();
    const row = await prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(row.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(row.passwordHash).not.toContain("Velvet-crown-2026");
    expect(row.role).toBe("CUSTOMER");
    expect(row.email).toBe("lerato@example.com");
  });
  it("normalises email and rejects duplicates with a non-specific message", async () => {
    await reg();
    await expect(reg("LERATO@Example.com")).rejects.toThrow(/couldn't create an account/);
  });
  it("links earlier guest orders to the new account", async () => {
    await prisma.order.create({ data: { reference: "QOC-261124-AAAAAA", viewTokenHash: "x", customerName: "L", customerEmail: "guest@example.com", customerPhone: "0821234567", addressLine1: "a", suburb: "s", city: "c", province: "GAUTENG", postalCode: "2000", subtotalCents: 1, totalCents: 1 } });
    const u = await reg("guest@example.com");
    expect(await prisma.order.count({ where: { userId: u.id } })).toBe(1);
  });
  it("issues a single-use email verification token", async () => {
    const u = await reg();
    await sendVerificationEmail(u.id);
    expect(await prisma.authToken.count({ where: { userId: u.id, type: "EMAIL_VERIFICATION" } })).toBe(1); // older token replaced
    const token = randomToken(32);
    await prisma.authToken.create({ data: { userId: u.id, type: "EMAIL_VERIFICATION", tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 60_000) } });
    expect(await verifyEmail(token)).toBe(true);
    expect(await verifyEmail(token)).toBe(false);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).emailVerifiedAt).not.toBeNull();
  });
});

describe("login", () => {
  it("accepts correct credentials and rejects wrong ones with one generic error", async () => {
    await reg();
    expect((await authenticate({ email: "lerato@example.com", password: "Velvet-crown-2026" })).ok).toBe(true);
    const wrong = await authenticate({ email: "lerato@example.com", password: "nope-nope-123" });
    const unknown = await authenticate({ email: "nobody@example.com", password: "nope-nope-123" });
    expect(wrong).toEqual({ ok: false, error: GENERIC_LOGIN_ERROR });
    expect(unknown).toEqual(wrong); // no account enumeration
  });
  it(`locks the account after ${MAX_FAILED_LOGINS} failures (brute-force protection)`, async () => {
    await reg();
    for (let i = 0; i < MAX_FAILED_LOGINS; i++) await authenticate({ email: "lerato@example.com", password: "bad-password-1" });
    const locked = await authenticate({ email: "lerato@example.com", password: "Velvet-crown-2026" });
    expect(locked.ok).toBe(false); // even the right password is refused while locked
    await prisma.user.update({ where: { email: "lerato@example.com" }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    expect((await authenticate({ email: "lerato@example.com", password: "Velvet-crown-2026" })).ok).toBe(true);
  });
  it("refuses customers on the admin login and refuses disabled accounts", async () => {
    await reg();
    expect((await authenticate({ email: "lerato@example.com", password: "Velvet-crown-2026" }, { staffOnly: true })).ok).toBe(false);
    const admin = await createUser("ADMIN", "Adm1n-password-long");
    expect((await authenticate({ email: admin.email, password: "Adm1n-password-long" }, { staffOnly: true })).ok).toBe(true);
    await prisma.user.update({ where: { id: admin.id }, data: { disabledAt: new Date() } });
    expect((await authenticate({ email: admin.email, password: "Adm1n-password-long" }, { staffOnly: true })).ok).toBe(false);
  });
});

describe("sessions", () => {
  it("stores only a hash of the session token and validates it", async () => {
    const u = await reg();
    const { token } = await createSession(u.id, "CUSTOMER");
    const row = await prisma.session.findFirstOrThrow({ where: { userId: u.id } });
    expect(row.tokenHash).toBe(hashToken(token));
    expect(row.tokenHash).not.toBe(token);
    expect((await validateSessionToken(token))?.id).toBe(u.id);
    expect(await validateSessionToken("forged-token-forged-token-forged")).toBeNull();
  });
  it("logout invalidates the session", async () => {
    const u = await reg();
    const { token } = await createSession(u.id, "CUSTOMER");
    await deleteSessionByToken(token);
    expect(await validateSessionToken(token)).toBeNull();
  });
  it("expired sessions are rejected and removed", async () => {
    const u = await reg();
    const { token } = await createSession(u.id, "CUSTOMER");
    await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await validateSessionToken(token)).toBeNull();
    expect(await prisma.session.count()).toBe(0);
  });
  it("staff sessions are short-lived (8h)", async () => {
    const a = await createUser("ADMIN");
    const { expiresAt } = await createSession(a.id, "ADMIN");
    expect(expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(8 * 3600_000 + 1000);
  });
  it("disabling a customer kills their sessions", async () => {
    const admin = await createUser("ADMIN");
    const u = await reg();
    const { token } = await createSession(u.id, "CUSTOMER");
    await setCustomerDisabled(admin, u.id, true);
    expect(await validateSessionToken(token)).toBeNull();
  });
});

describe("password reset", () => {
  it("responds identically for unknown emails and creates no token", async () => {
    await expect(requestPasswordReset("ghost@example.com")).resolves.toBeUndefined();
    expect(await prisma.authToken.count()).toBe(0);
  });
  it("creates a hashed, expiring token for known accounts", async () => {
    const u = await reg();
    await requestPasswordReset("Lerato@example.com");
    const t = await prisma.authToken.findFirstOrThrow({ where: { userId: u.id, type: "PASSWORD_RESET" } });
    expect(t.tokenHash).toHaveLength(64);
    expect(t.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(30 * 60_000 + 1000);
  });
  it("resets the password, invalidates ALL sessions, and the token is single-use", async () => {
    const u = await reg();
    const s1 = await createSession(u.id, "CUSTOMER");
    const s2 = await createSession(u.id, "CUSTOMER");
    const token = await issueResetToken(u.id);
    expect((await resetPassword({ token, password: "Brand-new-pass-99", confirmPassword: "Brand-new-pass-99" })).ok).toBe(true);
    expect(await validateSessionToken(s1.token)).toBeNull();
    expect(await validateSessionToken(s2.token)).toBeNull();
    expect((await authenticate({ email: u.email, password: "Velvet-crown-2026" })).ok).toBe(false);
    expect((await authenticate({ email: u.email, password: "Brand-new-pass-99" })).ok).toBe(true);
    expect((await resetPassword({ token, password: "Another-pass-777", confirmPassword: "Another-pass-777" })).ok).toBe(false);
  });
  it("rejects expired tokens", async () => {
    const u = await reg();
    const token = await issueResetToken(u.id);
    await prisma.authToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await resetPassword({ token, password: "Brand-new-pass-99", confirmPassword: "Brand-new-pass-99" })).ok).toBe(false);
  });
  it("change password requires the current password and revokes sessions", async () => {
    const u = await reg();
    const s = await createSession(u.id, "CUSTOMER");
    await expect(changePassword(u.id, "wrong-current-1", "Another-pass-777")).rejects.toThrow(/incorrect/);
    await changePassword(u.id, "Velvet-crown-2026", "Another-pass-777");
    expect(await validateSessionToken(s.token)).toBeNull();
  });
});
