import "server-only";
import { prisma } from "../db";
import { assertCan, type Actor } from "../auth/rbac";
import { audit } from "./audit";
import { settingsSchema } from "@/lib/validation";
import type { z } from "zod";

export async function getSettings() {
  return prisma.storeSettings.upsert({ where: { id: "store" }, update: {}, create: { id: "store" } });
}

export function deliveryFeeFor(subtotalCents: number, s: { deliveryFeeCents: number; freeDeliveryThresholdCents: number | null }): number {
  if (subtotalCents <= 0) return 0;
  if (s.freeDeliveryThresholdCents !== null && subtotalCents >= s.freeDeliveryThresholdCents) return 0;
  return s.deliveryFeeCents;
}

export async function updateSettings(actor: Actor, input: z.input<typeof settingsSchema>) {
  assertCan(actor, "settings:write");
  const d = settingsSchema.parse(input);
  const updated = await prisma.storeSettings.upsert({
    where: { id: "store" },
    create: { id: "store" },
    update: {
      contactEmail: d.contactEmail || null,
      contactPhone: d.contactPhone || null,
      whatsappNumber: d.whatsappNumber || null,
      orderNotificationEmail: d.orderNotificationEmail || null,
      deliveryFeeCents: d.deliveryFee,
      freeDeliveryThresholdCents: d.freeDeliveryThreshold === "" || d.freeDeliveryThreshold === undefined ? null : d.freeDeliveryThreshold,
      defaultLowStockThreshold: d.defaultLowStockThreshold,
      heroHeadline: d.heroHeadline,
      heroSubheadline: d.heroSubheadline,
      announcement: d.announcement || null,
      instagramUrl: d.instagramUrl || null,
      tiktokUrl: d.tiktokUrl || null,
      facebookUrl: d.facebookUrl || null,
      orderInstructions: d.orderInstructions || null,
    },
  });
  await audit(prisma, { actorId: actor.id, action: "settings.update", entityType: "StoreSettings", entityId: "store", metadata: { deliveryFeeCents: updated.deliveryFeeCents } });
  return updated;
}
