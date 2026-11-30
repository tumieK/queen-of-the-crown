import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { CrownMark } from "@/components/ui/logo";
import { getCurrentUser } from "@/server/auth/session";
import { isStaffRole } from "@/server/auth/rbac";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await getCurrentUser();
  if (user && isStaffRole(user.role)) redirect("/admin");
  const { denied } = await searchParams;
  return (
    <main id="main" className="flex min-h-screen items-center justify-center bg-gradient-to-br from-onyx via-plum-deep to-plum p-6">
      <div className="w-full max-w-sm rounded-xl bg-white p-8 shadow-2xl">
        <CrownMark className="mx-auto h-8 w-12" />
        <h1 className="mt-4 text-center font-display text-3xl">Store administration</h1>
        <p className="mt-1 text-center text-sm text-muted">Authorised staff only. All access is logged.</p>
        {denied && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">This account does not have administrator access.</p>}
        <div className="mt-6"><LoginForm admin /></div>
      </div>
    </main>
  );
}
