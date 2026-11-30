"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authenticate, registerCustomer, requestPasswordReset, resetPassword, changePassword, GENERIC_RESET_MESSAGE, GENERIC_LOGIN_ERROR } from "@/server/services/auth";
import { UserFacingError } from "@/server/services/errors";
import { startSession, endSession, requireUser } from "@/server/auth/session";
import { rateLimit } from "@/server/auth/rate-limit";
import { clientFingerprint } from "@/server/request";
import { hmac } from "@/server/auth/crypto";
import { isStaffRole } from "@/server/auth/rbac";
import { fieldErrors } from "@/lib/validation";

export interface AuthState {
  error?: string | null;
  message?: string | null;
  fields?: Record<string, string>;
}

/** Only allow same-site relative redirects (prevents open-redirects). */
function safeNext(next: FormDataEntryValue | null, fallback: string): string {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") && n.length < 200 ? n : fallback;
}

async function loginLimits(email: string) {
  const fp = await clientFingerprint();
  const [ip, acct] = await Promise.all([rateLimit(`login-ip:${fp}`, 20, 900), rateLimit(`login-acct:${hmac(email.toLowerCase())}`, 10, 900)]);
  return ip.allowed && acct.allowed;
}

export async function loginAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").slice(0, 254);
  if (!(await loginLimits(email))) return { error: GENERIC_LOGIN_ERROR };
  const res = await authenticate({ email, password: String(form.get("password") ?? "") });
  if (!res.ok) return { error: res.error };
  await endSession(); // drop any pre-existing session (fixation defence)
  await startSession(res.user.id, res.user.role);
  redirect(safeNext(form.get("next"), isStaffRole(res.user.role) ? "/admin" : "/account"));
}

export async function adminLoginAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").slice(0, 254);
  if (!(await loginLimits(email))) return { error: GENERIC_LOGIN_ERROR };
  const res = await authenticate({ email, password: String(form.get("password") ?? "") }, { staffOnly: true });
  if (!res.ok) return { error: res.error };
  await endSession();
  await startSession(res.user.id, res.user.role);
  redirect("/admin");
}

export async function registerAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const rl = await rateLimit(`register:${await clientFingerprint()}`, 5, 3600);
  if (!rl.allowed) return { error: "Too many sign-up attempts. Please try again later." };
  const input = Object.fromEntries(["name", "email", "phone", "password", "confirmPassword"].map((k) => [k, String(form.get(k) ?? "")]));
  let user;
  try {
    user = await registerCustomer(input);
  } catch (e) {
    if (e instanceof z.ZodError) return { error: "Please check the highlighted fields.", fields: fieldErrors(e) };
    if (e instanceof UserFacingError) return { error: e.message };
    throw e;
  }
  await endSession();
  await startSession(user.id, user.role);
  redirect(safeNext(form.get("next"), "/account?welcome=1"));
}

export async function logoutAction(): Promise<void> {
  await endSession();
  redirect("/");
}

export async function forgotPasswordAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").slice(0, 254);
  const fp = await clientFingerprint();
  const [a, b] = await Promise.all([rateLimit(`reset-ip:${fp}`, 5, 3600), rateLimit(`reset-acct:${hmac(email.toLowerCase())}`, 3, 3600)]);
  // Identical response in every case — never reveal whether the account exists.
  if (a.allowed && b.allowed && z.email().safeParse(email.trim()).success) await requestPasswordReset(email);
  return { message: GENERIC_RESET_MESSAGE };
}

export async function resetPasswordAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const rl = await rateLimit(`reset-submit:${await clientFingerprint()}`, 10, 3600);
  if (!rl.allowed) return { error: "Too many attempts. Please try again later." };
  try {
    const res = await resetPassword({ token: form.get("token"), password: form.get("password"), confirmPassword: form.get("confirmPassword") });
    if (!res.ok) return { error: res.error };
  } catch (e) {
    if (e instanceof z.ZodError) return { error: "Please check the highlighted fields.", fields: fieldErrors(e) };
    throw e;
  }
  redirect("/login?reset=1");
}

export async function changePasswordAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const user = await requireUser();
  const next = String(form.get("newPassword") ?? "");
  if (next !== String(form.get("confirmPassword") ?? "")) return { error: "Passwords do not match", fields: { confirmPassword: "Passwords do not match" } };
  try {
    await changePassword(user.id, String(form.get("currentPassword") ?? ""), next);
  } catch (e) {
    if (e instanceof UserFacingError) return { error: e.message, fields: e.fields };
    throw e;
  }
  // All sessions were revoked; sign back in on this device with a fresh session.
  await startSession(user.id, user.role);
  return { message: "Password updated. You've been signed out on all other devices." };
}
