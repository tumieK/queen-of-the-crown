import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ResetPasswordForm } from "@/components/auth-forms";
export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };
export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="New password" subtitle="Choose a strong password you haven't used before.">
      {token ? <ResetPasswordForm token={token} /> : <p className="text-center text-sm">This link is invalid. <Link href="/forgot-password" className="underline">Request a new one</Link>.</p>}
    </AuthShell>
  );
}
