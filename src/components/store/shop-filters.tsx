"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { TEXTURE_LABELS, TEXTURES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CloseIcon } from "./icons";

interface Props {
  categories: { slug: string; name: string; _count: { products: number } }[];
  lengths: number[];
  maxPriceRands: number;
}

/** Filter panel. Plain GET form (works without JS); JS enhances with instant navigation. */
export function ShopFilters({ categories, lengths, maxPriceRands }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const apply = (form: HTMLFormElement) => {
    const fd = new FormData(form);
    const sp = new URLSearchParams();
    for (const [k, v] of fd.entries()) if (typeof v === "string" && v !== "") sp.append(k, v);
    const sort = params.get("sort");
    if (sort && !sp.has("sort")) sp.set("sort", sort);
    start(() => router.push(`/shop?${sp.toString()}`, { scroll: false }));
  };

  const activeCount = ["category", "texture", "length", "min", "max", "inStock"].reduce((n, k) => n + params.getAll(k).length, 0);

  const form = (
    <form
      action="/shop"
      method="get"
      onChange={(e) => apply(e.currentTarget)}
      onSubmit={(e) => {
        e.preventDefault();
        apply(e.currentTarget);
        setOpen(false);
      }}
      className={cn("space-y-8 transition-opacity", pending && "opacity-60")}
      aria-busy={pending}
    >
      {params.get("q") && <input type="hidden" name="q" value={params.get("q")!} />}
      <fieldset>
        <legend className="eyebrow mb-4">Category</legend>
        <div className="space-y-2.5">
          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input type="radio" name="category" value="" defaultChecked={!params.get("category")} className="accent-gold-deep" /> All hair
          </label>
          {categories.map((c) => (
            <label key={c.slug} className="flex cursor-pointer items-center gap-3 text-sm">
              <input type="radio" name="category" value={c.slug} defaultChecked={params.get("category") === c.slug} className="accent-gold-deep" />
              <span className="flex-1">{c.name}</span>
              <span className="text-xs text-muted">{c._count.products}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="eyebrow mb-4">Texture</legend>
        <div className="flex flex-wrap gap-2">
          {TEXTURES.map((t) => (
            <label key={t} className="cursor-pointer">
              <input type="checkbox" name="texture" value={t} defaultChecked={params.getAll("texture").includes(t)} className="peer sr-only" />
              <span className="inline-block border border-sand px-3 py-1.5 text-xs transition-all peer-checked:border-onyx peer-checked:bg-onyx peer-checked:text-ivory peer-focus-visible:ring-2 peer-focus-visible:ring-gold-deep hover:border-onyx">
                {TEXTURE_LABELS[t]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {lengths.length > 0 && (
        <fieldset>
          <legend className="eyebrow mb-4">Length (inches)</legend>
          <div className="grid grid-cols-5 gap-1.5">
            {lengths.map((l) => (
              <label key={l} className="cursor-pointer">
                <input type="checkbox" name="length" value={l} defaultChecked={params.getAll("length").includes(String(l))} className="peer sr-only" />
                <span className="block border border-sand py-1.5 text-center text-xs transition-all peer-checked:border-onyx peer-checked:bg-onyx peer-checked:text-ivory peer-focus-visible:ring-2 peer-focus-visible:ring-gold-deep hover:border-onyx">{l}&quot;</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <fieldset>
        <legend className="eyebrow mb-4">Price (R)</legend>
        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="min">Minimum price</label>
          <input id="min" name="min" type="number" min={0} step={50} inputMode="numeric" placeholder="0" defaultValue={params.get("min") ?? ""} className="field-input py-2" />
          <span className="text-muted">–</span>
          <label className="sr-only" htmlFor="max">Maximum price</label>
          <input id="max" name="max" type="number" min={0} step={50} inputMode="numeric" placeholder={String(maxPriceRands)} defaultValue={params.get("max") ?? ""} className="field-input py-2" />
        </div>
      </fieldset>
      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <input type="checkbox" name="inStock" value="1" defaultChecked={params.get("inStock") === "1"} className="accent-gold-deep" /> In stock only
      </label>
      <div className="flex gap-3">
        <button type="submit" className="flex-1 bg-onyx py-3 text-xs font-semibold uppercase tracking-[0.2em] text-ivory">Apply</button>
        <a href="/shop" className="flex-1 border border-sand py-3 text-center text-xs font-semibold uppercase tracking-[0.2em]">Clear</a>
      </div>
    </form>
  );

  return (
    <>
      <button onClick={() => setOpen(true)} className="flex items-center gap-2 border border-onyx px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] lg:hidden" aria-expanded={open}>
        Filters {activeCount > 0 && <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[0.6rem] text-onyx">{activeCount}</span>}
      </button>
      <aside className="hidden lg:block" aria-label="Product filters">{form}</aside>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
            <motion.div className="absolute inset-0 bg-onyx/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-2xl bg-ivory px-6 pb-10 pt-6" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "tween", duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
              <div className="mb-6 flex items-center justify-between">
                <h2 className="font-display text-2xl">Filter</h2>
                <button onClick={() => setOpen(false)} aria-label="Close filters" className="p-2"><CloseIcon className="h-5 w-5" /></button>
              </div>
              {form}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

export function SortSelect() {
  const params = useSearchParams();
  const router = useRouter();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="sort" className="text-xs uppercase tracking-[0.18em] text-muted">Sort</label>
      <select
        id="sort"
        value={params.get("sort") ?? "newest"}
        onChange={(e) => {
          const sp = new URLSearchParams(params.toString());
          sp.set("sort", e.target.value);
          sp.delete("page");
          router.push(`/shop?${sp.toString()}`, { scroll: false });
        }}
        className="border border-sand bg-white px-3 py-2 text-sm focus:border-gold-deep focus:outline-none"
      >
        <option value="newest">Newest arrivals</option>
        <option value="featured">Featured</option>
        <option value="price-asc">Price: low to high</option>
        <option value="price-desc">Price: high to low</option>
      </select>
    </div>
  );
}
