import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { RegisterForm } from "@/components/auth-forms";
export const metadata: Metadata = { title: "Create account", robots: { index: false } };
export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell title="Join the royal family" subtitle="Optional — you can always check out as a guest.">
      <RegisterForm next={next} />
    </AuthShell>
  );
}
