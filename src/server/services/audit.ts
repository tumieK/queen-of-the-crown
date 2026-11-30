import "server-only";
import type { Prisma } from "@prisma/client";
import type { Db } from "../db";

const SENSITIVE_KEYS = /password|token|secret|hash|card|cvv/i;

function scrub(meta: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
  if (!meta) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) out[k] = SENSITIVE_KEYS.test(k) ? "[redacted]" : v;
  return out as Prisma.InputJsonValue;
}

export async function audit(
  db: Db,
  entry: { actorId: string | null; action: string; entityType: string; entityId?: string | null; metadata?: Record<string, unknown>; ipHash?: string | null },
): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      metadata: scrub(entry.metadata),
      ipHash: entry.ipHash ?? null,
    },
  });
}
