import Image from "next/image";
import Link from "next/link";
import type { ProductCardData } from "@/server/services/catalog";
import { Price } from "@/components/ui/misc";
import { TEXTURE_LABELS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Tilt } from "@/components/immersive/tilt";

export function ProductCard({ product, priority = false }: { product: ProductCardData; priority?: boolean }) {
  const [img1, img2] = product.images;
  const available = product.isAvailable ? product.variants.reduce((s, v) => s + Math.max(0, v.stockOnHand - v.reserved), 0) : 0;
  const cheapest = product.variants.reduce<(typeof product.variants)[number] | null>((m, v) => (!m || v.priceCents < m.priceCents ? v : m), null);
  const multiplePrices = new Set(product.variants.map((v) => v.priceCents)).size > 1;
  const onSale = cheapest?.compareAtPriceCents && cheapest.compareAtPriceCents > cheapest.priceCents;

  return (
    <article className="group relative">
      <Link href={`/products/${product.slug}`} data-cursor="View" className="block focus-visible:outline-offset-4">
        <Tilt className="relative aspect-[4/5] overflow-hidden bg-cream shadow-[0_30px_50px_-35px_rgba(18,13,16,0.6)]">
          {img1 ? (
            <>
              <Image
                src={img1.url}
                alt={img1.alt}
                fill
                priority={priority}
                sizes="(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw"
                className={cn("object-cover transition-all duration-[1.2s] ease-[var(--ease-luxe)] group-hover:scale-[1.06]", img2 && "group-hover:opacity-0")}
              />
              {img2 && <Image src={img2.url} alt="" fill sizes="(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw" className="scale-105 object-cover opacity-0 transition-all duration-[1.2s] ease-[var(--ease-luxe)] group-hover:scale-100 group-hover:opacity-100" />}
            </>
          ) : (
            <div className="flex h-full items-center justify-center font-display text-xl text-muted">Queen of the Crown</div>
          )}
          <div className="absolute left-3 top-3 flex flex-col gap-1.5">
            {product.isBestSeller && <span className="bg-onyx px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-champagne">Best seller</span>}
            {onSale && <span className="bg-rose-deep px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-white">Sale</span>}
            {available === 0 && <span className="bg-white/90 px-2.5 py-1 text-[0.6rem] font-semibold uppercase tracking-[0.2em] text-danger">Sold out</span>}
          </div>
          <div className="absolute inset-x-3 bottom-3 translate-y-3 opacity-0 transition-all duration-500 ease-[var(--ease-luxe)] group-hover:translate-y-0 group-hover:opacity-100 max-md:hidden">
            <span className="block bg-ivory/95 py-3 text-center text-[0.65rem] font-semibold uppercase tracking-[0.22em] text-onyx backdrop-blur">
              {available > 0 ? "View & choose length" : "View details"}
            </span>
          </div>
        </Tilt>
        <div className="mt-4 space-y-1">
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.22em] text-gold-deep">{TEXTURE_LABELS[product.texture]} · {product.category.name}</p>
          <h3 className="font-display text-xl leading-snug text-onyx transition-colors group-hover:text-plum">{product.name}</h3>
          {cheapest && <Price cents={cheapest.priceCents} compareAt={cheapest.compareAtPriceCents} from={multiplePrices} className="text-sm" />}
        </div>
      </Link>
    </article>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: ProductCardData[]; priorityCount?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={i < priorityCount} />
      ))}
    </div>
  );
}
