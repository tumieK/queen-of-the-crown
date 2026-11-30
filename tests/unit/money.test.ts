import { describe, expect, it } from "vitest";
import { formatZAR, parseRandsToCents, centsToInput, multiplyCents } from "@/lib/money";

describe("money (integer cents, ZAR)", () => {
  it("formats cents as Rand with thousands separators", () => {
    expect(formatZAR(125000)).toBe("R1 250.00");
    expect(formatZAR(5)).toBe("R0.05");
    expect(formatZAR(123456789)).toBe("R1 234 567.89");
    expect(formatZAR(250000, { showCents: false })).toBe("R2 500");
  });
  it("rejects non-integer cents", () => expect(() => formatZAR(10.5)).toThrow());
  it("parses admin input without floating point errors", () => {
    expect(parseRandsToCents("1250")).toBe(125000);
    expect(parseRandsToCents("1 250.5")).toBe(125050);
    expect(parseRandsToCents("R1,250.99")).toBe(125099);
    expect(parseRandsToCents("0.1")).toBe(10);
    expect(parseRandsToCents("19.99")).toBe(1999); // 19.99*100 = 1998.9999… in float
  });
  it("rejects invalid amounts", () => {
    for (const bad of ["", "abc", "-5", "1.234", "1e5", "12..3"]) expect(parseRandsToCents(bad)).toBeNull();
  });
  it("round-trips for form inputs", () => {
    expect(centsToInput(125050)).toBe("1250.50");
    expect(parseRandsToCents(centsToInput(99))).toBe(99);
  });
  it("multiplies integers only", () => {
    expect(multiplyCents(1999, 3)).toBe(5997);
    expect(() => multiplyCents(19.99, 3)).toThrow();
  });
});
