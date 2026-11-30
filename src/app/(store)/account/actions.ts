"use server";
import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/session";
import { sendVerificationEmail } from "@/server/services/auth";
import { rateLimit } from "@/server/auth/rate-limit";

export async function resendVerificationAction(): Promise<void> {
  const user = await requireUser();
  const rl = await rateLimit(`verify-resend:${user.id}`, 3, 3600);
  if (rl.allowed) await sendVerificationEmail(user.id);
  redirect("/account?sent=1");
}
