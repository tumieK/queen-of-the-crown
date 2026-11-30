"use client";
import { keepValues } from "@/components/ui/keep-values";
import { useActionState } from "react";
import { saveSettingsAction, type AdminState } from "@/app/admin/(panel)/actions";
import { AdminButton, Notice } from "./ui";

export function SettingsForm({ s }: { s: Record<string, string> & { heroImageUrl: string; boutiqueImageUrl: string; storyImageUrl: string } }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(saveSettingsAction, {});
  const f = state.fields ?? {};
  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-sm">{label}
      <input name={name} defaultValue={s[name]} className="admin-input mt-1" {...props} />
      {f[name] && <span className="text-xs text-danger" role="alert">{f[name]}</span>}
    </label>
  );
  return (
    <form action={action} onSubmit={keepValues(action)} className="grid gap-4 lg:grid-cols-2">
      <div className="space-y-2 lg:col-span-2">
        {state.error && <Notice kind="error">{state.error}</Notice>}
        {state.message && <Notice kind="success">{state.message}</Notice>}
      </div>
      <section className="admin-card space-y-3">
        <h2 className="font-display text-xl">Delivery & stock</h2>
        {field("deliveryFee", "Standard delivery fee (R)", { inputMode: "decimal", required: true })}
        {field("freeDeliveryThreshold", "Free delivery from (R) — leave blank to disable", { inputMode: "decimal" })}
        {field("defaultLowStockThreshold", "Default low-stock alert level", { type: "number", min: 0, required: true })}
      </section>
      <section className="admin-card space-y-3">
        <h2 className="font-display text-xl">Contact & notifications</h2>
        {field("orderNotificationEmail", "Send new-order alerts to", { type: "email" })}
        {field("contactEmail", "Public contact email", { type: "email" })}
        {field("contactPhone", "Public phone number")}
        {field("whatsappNumber", "WhatsApp number (e.g. +27821234567)")}
      </section>
      <section className="admin-card space-y-3">
        <h2 className="font-display text-xl">Homepage</h2>
        {field("heroHeadline", "Hero headline (last word is highlighted in gold)", { required: true, maxLength: 80 })}
        <label className="block text-sm">Hero sub-headline<textarea name="heroSubheadline" defaultValue={s.heroSubheadline} rows={2} maxLength={250} className="admin-input mt-1" required /></label>
        {field("announcement", "Announcement bar text (blank to hide)", { maxLength: 140 })}
      </section>
      <section className="admin-card space-y-3">
        <h2 className="font-display text-xl">Social & order message</h2>
        {field("instagramUrl", "Instagram URL", { type: "url" })}
        {field("tiktokUrl", "TikTok URL", { type: "url" })}
        {field("facebookUrl", "Facebook URL", { type: "url" })}
        <label className="block text-sm">Message shown after ordering<textarea name="orderInstructions" defaultValue={s.orderInstructions} rows={3} maxLength={1000} className="admin-input mt-1" /></label>
      </section>
      <section className="admin-card space-y-4 lg:col-span-2">
        <div>
          <h2 className="font-display text-xl">Store photography</h2>
          <p className="text-xs text-muted">Large atmospheric photos that make the site feel like walking into your boutique. Use your own photos (landscape, at least 2000px wide works best). JPEG, PNG or WebP up to 8 MB.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {([["heroImage", "heroImageUrl", "removeHero", "Opening hero (full screen)"], ["boutiqueImage", "boutiqueImageUrl", "removeBoutique", "“Step inside” — your boutique interior"], ["storyImage", "storyImageUrl", "removeStory", "Our story"]] as const).map(([field, current, remove, label]) => (
            <div key={field} className="space-y-2 rounded-lg border border-sand p-3">
              <p className="text-sm font-medium">{label}</p>
              {s[current] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s[current]} alt="" className="aspect-video w-full rounded object-cover" />
              ) : (
                <p className="flex aspect-video items-center justify-center rounded bg-cream text-center text-xs text-muted">Using the built-in stand-in photo</p>
              )}
              <input name={field} type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-xs" aria-label={`Upload ${label}`} />
              {s[current] && <label className="flex items-center gap-2 text-xs"><input type="checkbox" name={remove} /> Remove (use stand-in)</label>}
            </div>
          ))}
        </div>
      </section>
      <div className="lg:col-span-2"><AdminButton disabled={pending} className="px-8 py-3">{pending ? "Saving…" : "Save settings"}</AdminButton></div>
    </form>
  );
}
