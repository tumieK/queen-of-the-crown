"use client";
import { useActionState, useEffect, useMemo, useState } from "react";
import { saveProductAction, type AdminState } from "@/app/admin/(panel)/actions";
import { TEXTURES, TEXTURE_LABELS } from "@/lib/constants";
import { slugify } from "@/lib/utils";
import { AdminButton, Notice } from "./ui";

export interface VariantRow {
  id?: string;
  sku: string;
  lengthInches: string;
  colour: string;
  bundleSize: string;
  label: string;
  price: string;
  compareAtPrice: string;
  stock: string;
  reserved?: number;
  lowStockThreshold: string;
  isActive: boolean;
}

export interface ProductFormValues {
  id?: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  texture: string;
  origin: string;
  hairType: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isAvailable: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  seoTitle: string;
  seoDescription: string;
  variants: VariantRow[];
}

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_BYTES = 8 * 1024 * 1024;
const emptyVariant = (sku = ""): VariantRow => ({ sku, lengthInches: "", colour: "Natural Black (1B)", bundleSize: "", label: "", price: "", compareAtPrice: "", stock: "0", lowStockThreshold: "3", isActive: true });

export function ProductForm({ initial, categories }: { initial: ProductFormValues; categories: { id: string; name: string }[] }) {
  const [v, setV] = useState(initial);
  const [state, action, pending] = useActionState<AdminState, FormData>(saveProductAction, {});
  const [previews, setPreviews] = useState<{ url: string; name: string; error?: string }[]>([]);
  const errors = state.fields ?? {};
  const set = <K extends keyof ProductFormValues>(k: K, val: ProductFormValues[K]) => setV((s) => ({ ...s, [k]: val }));
  const setVariant = (i: number, patch: Partial<VariantRow>) => setV((s) => ({ ...s, variants: s.variants.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const skuPrefix = useMemo(() => "QOC-" + (v.name.match(/\b[A-Za-z0-9]/g) ?? []).join("").toUpperCase().slice(0, 5), [v.name]);
  useEffect(() => () => previews.forEach((p) => URL.revokeObjectURL(p.url)), [previews]);

  const payload = JSON.stringify({
    ...v,
    id: undefined,
    variants: v.variants.map((x) => ({
      id: x.id, sku: x.sku, lengthInches: x.lengthInches, colour: x.colour, bundleSize: x.bundleSize, label: x.label,
      price: x.price, compareAtPrice: x.compareAtPrice, initialStock: x.stock, lowStockThreshold: x.lowStockThreshold, isActive: x.isActive,
    })),
  });

  const err = (k: string) => errors[k] && <p className="mt-1 text-xs text-danger" role="alert">{errors[k]}</p>;
  const variantErr = (i: number) => Object.entries(errors).filter(([k]) => k.startsWith(`variants.${i}.`)).map(([k, m]) => `${k.split(".")[2]}: ${m}`).join(" · ");

  return (
    <form action={action} className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <input type="hidden" name="payload" value={payload} />
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <div className="space-y-4">
        {state.error && <Notice kind="error">{state.error}</Notice>}
        {state.message && <Notice kind="success">{state.message}</Notice>}
        <section className="admin-card space-y-4">
          <h2 className="font-display text-xl">Details</h2>
          <label className="block text-sm">Product name *
            <input className="admin-input mt-1" value={v.name} maxLength={150} required onChange={(e) => set("name", e.target.value)} onBlur={() => !v.slug && set("slug", slugify(v.name))} />
            {err("name")}
          </label>
          <label className="block text-sm">URL slug
            <div className="mt-1 flex items-center rounded-md border border-sand bg-cream/40 text-sm"><span className="px-3 text-muted">/products/</span><input className="w-full rounded-r-md border-l border-sand bg-white px-3 py-2 focus:outline-none" value={v.slug} maxLength={80} onChange={(e) => set("slug", slugify(e.target.value))} /></div>
            {err("slug")}
          </label>
          <label className="block text-sm">Short description (shown under the title)
            <input className="admin-input mt-1" value={v.shortDescription} maxLength={300} onChange={(e) => set("shortDescription", e.target.value)} />
          </label>
          <label className="block text-sm">Full description *
            <textarea className="admin-input mt-1" rows={7} value={v.description} maxLength={5000} required onChange={(e) => set("description", e.target.value)} />
            {err("description")}
          </label>
        </section>

        <section className="admin-card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl">Variants, prices & stock</h2>
              <p className="text-xs text-muted">Each length / colour / bundle option is its own SKU with its own price and stock. Prices in Rand.</p>
            </div>
            <AdminButton type="button" variant="secondary" onClick={() => set("variants", [...v.variants, emptyVariant(`${skuPrefix}-${v.variants.length + 1}`)])}>+ Add variant</AdminButton>
          </div>
          {err("variants")}
          <div className="space-y-3">
            {v.variants.map((x, i) => (
              <fieldset key={x.id ?? `new-${i}`} className="rounded-lg border border-sand p-3">
                <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">Variant {i + 1}{x.id ? "" : " (new)"}</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="text-xs">SKU *<input className="admin-input mt-1 font-mono uppercase" value={x.sku} maxLength={40} onChange={(e) => setVariant(i, { sku: e.target.value.toUpperCase() })} /></label>
                  <label className="text-xs">Length (inches)<input className="admin-input mt-1" type="number" min={4} max={60} value={x.lengthInches} onChange={(e) => setVariant(i, { lengthInches: e.target.value })} /></label>
                  <label className="text-xs">Colour<input className="admin-input mt-1" value={x.colour} maxLength={60} onChange={(e) => setVariant(i, { colour: e.target.value })} /></label>
                  <label className="text-xs">Bundles in set<input className="admin-input mt-1" type="number" min={1} max={10} value={x.bundleSize} placeholder="1" onChange={(e) => setVariant(i, { bundleSize: e.target.value })} /></label>
                  <label className="text-xs">Price (R) *<input className="admin-input mt-1" inputMode="decimal" value={x.price} placeholder="1250.00" onChange={(e) => setVariant(i, { price: e.target.value })} /></label>
                  <label className="text-xs">Was price (R)<input className="admin-input mt-1" inputMode="decimal" value={x.compareAtPrice} placeholder="optional" onChange={(e) => setVariant(i, { compareAtPrice: e.target.value })} /></label>
                  <label className="text-xs">{x.id ? "Stock on hand" : "Initial stock"}<input className="admin-input mt-1" type="number" min={x.reserved ?? 0} value={x.stock} onChange={(e) => setVariant(i, { stock: e.target.value })} /></label>
                  <label className="text-xs">Low-stock alert at<input className="admin-input mt-1" type="number" min={0} value={x.lowStockThreshold} onChange={(e) => setVariant(i, { lowStockThreshold: e.target.value })} /></label>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-2"><input type="checkbox" checked={x.isActive} onChange={(e) => setVariant(i, { isActive: e.target.checked })} /> Available for sale</label>
                  {!!x.reserved && <span className="text-muted">{x.reserved} reserved for open orders</span>}
                  {v.variants.length > 1 && <button type="button" className="text-danger hover:underline" onClick={() => set("variants", v.variants.filter((_, j) => j !== i))}>Remove variant</button>}
                </div>
                {variantErr(i) && <p className="mt-1 text-xs text-danger" role="alert">{variantErr(i)}</p>}
              </fieldset>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">Removing a variant that has been ordered before will deactivate it instead of deleting it, so order history stays intact.</p>
        </section>

        <section className="admin-card">
          <h2 className="font-display text-xl">{v.id ? "Add more images" : "Images"}</h2>
          <p className="mb-3 text-xs text-muted">JPEG, PNG or WebP, up to 8 MB each. Images are checked, resized, converted to WebP and stripped of location metadata automatically.</p>
          <input
            type="file"
            name="images"
            accept={ACCEPT}
            multiple
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-onyx file:px-4 file:py-2 file:text-ivory"
            onChange={(e) => {
              previews.forEach((p) => URL.revokeObjectURL(p.url));
              const files = Array.from(e.target.files ?? []);
              setPreviews(files.map((f) => ({ url: URL.createObjectURL(f), name: f.name, error: !ACCEPT.split(",").includes(f.type) ? "Unsupported format" : f.size > MAX_BYTES ? "Larger than 8 MB" : undefined })));
            }}
          />
          {previews.length > 0 && (
            <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
              {previews.map((p) => (
                <li key={p.url} className="relative aspect-[4/5] overflow-hidden rounded-md bg-cream">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt={`Preview of ${p.name}`} className="h-full w-full object-cover" />
                  {p.error && <span className="absolute inset-x-0 bottom-0 bg-danger px-1 py-0.5 text-[0.6rem] text-white">{p.error}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="space-y-4">
        <section className="admin-card space-y-3">
          <h2 className="font-display text-xl">Visibility</h2>
          <label className="block text-sm">Status
            <select className="admin-input mt-1" value={v.status} onChange={(e) => set("status", e.target.value as ProductFormValues["status"])}>
              <option value="DRAFT">Draft — hidden from store</option>
              <option value="ACTIVE">Active — visible on store</option>
              <option value="ARCHIVED">Archived — hidden, history kept</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.isAvailable} onChange={(e) => set("isAvailable", e.target.checked)} /> Available to order</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} /> Featured on homepage</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.isBestSeller} onChange={(e) => set("isBestSeller", e.target.checked)} /> Best seller badge</label>
        </section>
        <section className="admin-card space-y-3">
          <h2 className="font-display text-xl">Organisation</h2>
          <label className="block text-sm">Category *
            <select className="admin-input mt-1" value={v.categoryId} required onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">Select…</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            {err("categoryId")}
          </label>
          <label className="block text-sm">Hair texture *
            <select className="admin-input mt-1" value={v.texture} required onChange={(e) => set("texture", e.target.value)}>
              <option value="">Select…</option>
              {TEXTURES.map((t) => <option key={t} value={t}>{TEXTURE_LABELS[t]}</option>)}
            </select>
            {err("texture")}
          </label>
          <label className="block text-sm">Origin<input className="admin-input mt-1" value={v.origin} maxLength={60} placeholder="e.g. Brazilian" onChange={(e) => set("origin", e.target.value)} /></label>
          <label className="block text-sm">Hair type<input className="admin-input mt-1" value={v.hairType} maxLength={100} placeholder="e.g. 100% Virgin Human Hair" onChange={(e) => set("hairType", e.target.value)} /></label>
        </section>
        <section className="admin-card space-y-3">
          <h2 className="font-display text-xl">Search engines (SEO)</h2>
          <label className="block text-sm">Page title <span className="text-xs text-muted">({v.seoTitle.length}/70)</span><input className="admin-input mt-1" value={v.seoTitle} maxLength={70} placeholder={v.name} onChange={(e) => set("seoTitle", e.target.value)} /></label>
          <label className="block text-sm">Meta description <span className="text-xs text-muted">({v.seoDescription.length}/170)</span><textarea className="admin-input mt-1" rows={3} value={v.seoDescription} maxLength={170} onChange={(e) => set("seoDescription", e.target.value)} /></label>
        </section>
        <AdminButton className="w-full py-3" disabled={pending}>{pending ? "Saving…" : v.id ? "Save changes" : "Create product"}</AdminButton>
      </aside>
    </form>
  );
}
