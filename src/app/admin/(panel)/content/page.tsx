import { requireStaff } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { PageHeader } from "@/components/admin/admin-shell";
import { Pill, AdminLink } from "@/components/admin/ui";
import { NewTestimonialForm, TestimonialRowActions } from "@/components/admin/testimonial-forms";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Testimonials & newsletter" };

export default async function ContentPage() {
  await requireStaff("content:write");
  const [testimonials, subs, subCount] = await Promise.all([
    prisma.testimonial.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
    prisma.newsletterSubscriber.findMany({ where: { unsubscribedAt: null }, orderBy: { createdAt: "desc" }, take: 25, select: { email: true, createdAt: true } }),
    prisma.newsletterSubscriber.count({ where: { unsubscribedAt: null } }),
  ]);
  return (
    <>
      <PageHeader title="Testimonials & newsletter" />
      <section className="admin-card mb-4">
        <h2 className="mb-1 font-display text-xl">Testimonials</h2>
        <p className="mb-3 text-xs text-muted">Only publish genuine customer feedback you have permission to use. The sample testimonials from setup should be replaced before launch.</p>
        <NewTestimonialForm />
        <ul className="mt-4 divide-y divide-sand">
          {testimonials.map((t) => (
            <li key={t.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
              <div className="max-w-2xl"><p>&ldquo;{t.quote}&rdquo;</p><p className="mt-1 text-xs text-muted">{t.author}{t.location ? ` · ${t.location}` : ""} · {t.rating}/5 {!t.isActive && <Pill>hidden</Pill>}</p></div>
              <TestimonialRowActions id={t.id} active={t.isActive} />
            </li>
          ))}
        </ul>
      </section>
      <section className="admin-card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div><h2 className="font-display text-xl">Newsletter subscribers</h2><p className="text-xs text-muted">{subCount} active. Export to your email marketing tool (e.g. Mailchimp, Brevo).</p></div>
          <AdminLink href="/admin/newsletter-export" variant="secondary" prefetch={false}>Download CSV</AdminLink>
        </div>
        <ul className="divide-y divide-sand text-sm">{subs.map((s) => <li key={s.email} className="flex justify-between py-2"><span>{s.email}</span><span className="text-xs text-muted">{formatDate(s.createdAt)}</span></li>)}</ul>
      </section>
    </>
  );
}
