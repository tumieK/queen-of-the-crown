import { readFile } from "node:fs/promises";
import path from "node:path";
import { LOCAL_UPLOAD_ROOT, SAFE_KEY } from "@/server/storage/local";

export const runtime = "nodejs";

const TYPES: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" };

/** Read-only server for locally stored uploads. Strict key whitelist prevents path traversal. */
export async function GET(_req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  const key = parts.join("/");
  if (!SAFE_KEY.test(key)) return new Response("Not found", { status: 404 });
  const full = path.join(LOCAL_UPLOAD_ROOT, key);
  if (!full.startsWith(LOCAL_UPLOAD_ROOT + path.sep)) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(full);
    const ext = key.split(".").pop()!;
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable", // keys are random & never reused
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
