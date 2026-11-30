import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { unsubscribe } from "@/server/services/newsletter";
export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const ok = token ? await unsubscribe(token) : false;
  return <AuthShell title={ok ? "You've been unsubscribed" : "Link not recognised"} subtitle={ok ? "You won't receive further newsletters. We'll miss you!" : "This unsubscribe link is invalid."}><span /></AuthShell>;
}
