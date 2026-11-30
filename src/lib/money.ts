/**
 * Money helpers. All amounts are integer cents (ZAR).
 * Never use floating point arithmetic for money.
 */

/** Format integer cents as South African Rand, e.g. 125000 -> "R1 250.00". Deterministic (no ICU) to avoid hydration mismatches. */
export function formatZAR(cents: number, opts: { showCents?: boolean } = {}): string {
  if (!Number.isInteger(cents)) throw new Error("formatZAR expects integer cents");
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const rands = Math.floor(abs / 100);
  const rem = abs % 100;
  const grouped = rands.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const showCents = opts.showCents ?? true;
  const body = showCents ? `${grouped}.${rem.toString().padStart(2, "0")}` : grouped;
  return `${negative ? "-" : ""}R${body}`;
}

/**
 * Parse a Rand amount typed by an admin ("1250", "1 250.50", "R1,250.5") into integer cents.
 * Returns null for invalid input. Parses as a string – no float maths.
 */
export function parseRandsToCents(input: string | number): number | null {
  const raw = String(input).trim().replace(/^R\s*/i, "").replace(/[\s ,]/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(raw)) return null;
  const [whole, frac = ""] = raw.split(".");
  return parseInt(whole, 10) * 100 + parseInt(frac.padEnd(2, "0"), 10);
}

/** Cents -> plain decimal string for form inputs, e.g. 125050 -> "1250.50" */
export function centsToInput(cents: number): string {
  return `${Math.floor(cents / 100)}.${(cents % 100).toString().padStart(2, "0")}`;
}

export function multiplyCents(unitCents: number, qty: number): number {
  if (!Number.isInteger(unitCents) || !Number.isInteger(qty)) throw new Error("integer required");
  return unitCents * qty;
}
