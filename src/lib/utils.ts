export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/["'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function variantLabel(v: { label?: string | null; lengthInches?: number | null; colour?: string | null; bundleSize?: number | null }): string {
  if (v.label) return v.label;
  const parts: string[] = [];
  if (v.lengthInches) parts.push(`${v.lengthInches}"`);
  if (v.colour) parts.push(v.colour);
  if (v.bundleSize && v.bundleSize > 1) parts.push(`${v.bundleSize} bundles`);
  return parts.join(" · ") || "Standard";
}

export function formatDate(d: Date | string, withTime = false): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return date.toLocaleString("en-ZA", {
    timeZone: "Africa/Johannesburg",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

/** Mask an email for low-trust display, e.g. "th***@gmail.com" */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 2)}***@${domain}`;
}
