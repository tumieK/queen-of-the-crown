import { CrownMark } from "@/components/ui/logo";
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden py-16 sm:py-24">
      <div className="pointer-events-none absolute -left-20 top-0 h-80 w-80 rounded-full bg-blush/60 blur-[100px]" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-champagne/60 blur-[100px]" aria-hidden="true" />
      <div className="container-luxe relative max-w-md">
        <div className="bg-white p-8 shadow-[0_30px_80px_-40px_rgba(18,13,16,0.35)] sm:p-10">
          <CrownMark className="mx-auto mb-4 h-8 w-12" />
          <h1 className="text-center text-4xl">{title}</h1>
          {subtitle && <p className="mt-2 text-center text-sm text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
