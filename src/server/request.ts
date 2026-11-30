import "server-only";
import { headers } from "next/headers";
import { hmac } from "./auth/crypto";

/** Best-effort client IP (behind Vercel/proxy). Returned only as a keyed hash. */
export async function clientFingerprint(): Promise<string> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return hmac(ip);
}

export async function userAgent(): Promise<string | null> {
  const h = await headers();
  return h.get("user-agent")?.slice(0, 200) ?? null;
}
