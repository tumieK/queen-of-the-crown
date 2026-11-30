import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/server/auth/session";
export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;
  if (await getCurrentUser()) redirect("/account");
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to view your orders and checkout faster.">
      <LoginForm next={next} notice={reset ? "Your password has been updated. Please sign in." : undefined} />
    </AuthShell>
  );
}
