import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ButtonLink } from "@/components/ui/button";
import { verifyEmail } from "@/server/services/auth";
export const metadata: Metadata = { title: "Verify email", robots: { index: false }, referrer: "no-referrer" };
export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const ok = token ? await verifyEmail(token) : false;
  return (
    <AuthShell title={ok ? "Email verified" : "Link expired"} subtitle={ok ? "Thank you — your email address is confirmed." : "This verification link is invalid or has already been used."}>
      <ButtonLink href={ok ? "/account" : "/login"} className="w-full">{ok ? "Go to my account" : "Sign in"}</ButtonLink>
    </AuthShell>
  );
}
