import "server-only";
import { prisma } from "../db";
import { assertCan, type Actor } from "../auth/rbac";
import { audit } from "./audit";
import { testimonialSchema } from "@/lib/validation";

export async function createTestimonial(actor: Actor, input: unknown) {
  assertCan(actor, "content:write");
  const d = testimonialSchema.parse(input);
  const t = await prisma.testimonial.create({ data: { author: d.author, location: d.location || null, quote: d.quote, rating: d.rating } });
  await audit(prisma, { actorId: actor.id, action: "testimonial.create", entityType: "Testimonial", entityId: t.id });
  return t;
}

export async function toggleTestimonial(actor: Actor, id: string) {
  assertCan(actor, "content:write");
  const t = await prisma.testimonial.findUniqueOrThrow({ where: { id } });
  return prisma.testimonial.update({ where: { id }, data: { isActive: !t.isActive } });
}

export async function deleteTestimonial(actor: Actor, id: string) {
  assertCan(actor, "content:write");
  await prisma.testimonial.delete({ where: { id } });
  await audit(prisma, { actorId: actor.id, action: "testimonial.delete", entityType: "Testimonial", entityId: id });
}
