import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { createSession, deleteSessionByToken, validateSessionToken, type SessionUser } from "./session-store";
import { assertCan, isStaffRole, type Actor, type Permission } from "./rbac";
import { userAgent } from "../request";

export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-qotc_session" : "qotc_session";

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  return validateSessionToken(store.get(SESSION_COOKIE)?.value);
});

export async function startSession(userId: string, role: Role): Promise<void> {
  const { token, expiresAt } = await createSession(userId, role, await userAgent());
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSessionByToken(token);
  store.delete(SESSION_COOKIE);
}

/** For customer-only pages. */
export async function requireUser(next = "/account"): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** For admin pages/actions. Redirects anonymous users; throws for authenticated non-staff. */
export async function requireStaff(permission: Permission = "dashboard:view"): Promise<SessionUser & Actor> {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");
  if (!isStaffRole(user.role)) redirect("/admin/login?denied=1");
  assertCan(user, permission);
  return user;
}
