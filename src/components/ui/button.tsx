import Link from "next/link";
import { forwardRef, type ButtonHTMLAttributes, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "gold" | "outline" | "ghost" | "light" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "group relative inline-flex items-center justify-center gap-2 overflow-hidden font-sans font-semibold uppercase tracking-[0.18em] transition-all duration-300 ease-[var(--ease-luxe)] disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]";
const variants: Record<Variant, string> = {
  primary: "bg-onyx text-ivory hover:bg-plum hover:shadow-[0_10px_30px_-10px_rgba(59,29,42,0.6)]",
  gold: "bg-gradient-to-r from-gold-deep via-gold to-gold-light text-onyx hover:shadow-[0_10px_30px_-10px_rgba(198,162,107,0.8)] bg-[length:200%_100%] hover:bg-right",
  outline: "border border-onyx/80 text-onyx hover:bg-onyx hover:text-ivory",
  ghost: "text-onyx hover:bg-cream",
  light: "border border-ivory/70 text-ivory hover:bg-ivory hover:text-onyx",
  danger: "bg-danger text-white hover:bg-danger/90",
};
const sizes: Record<Size, string> = { sm: "px-4 py-2 text-[0.65rem]", md: "px-6 py-3 text-[0.7rem]", lg: "px-9 py-4 text-xs" };

export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }>(
  function Button({ variant = "primary", size = "md", className, loading, children, disabled, ...props }, ref) {
    return (
      <button ref={ref} className={buttonClasses(variant, size, className)} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
        {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />}
        <span className="relative">{children}</span>
      </button>
    );
  },
);

export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
