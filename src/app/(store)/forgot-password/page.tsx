import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/auth-forms";
export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };
export default function ForgotPage() {
  return (
    <AuthShell title="Reset password" subtitle="Enter your email and we'll send a secure, single-use reset link.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
