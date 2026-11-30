import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductBySlug, getRelatedProducts } from "@/server/services/catalog";
import { ProductGallery } from "@/components/store/product-gallery";
import { AddToCart } from "@/components/store/add-to-cart";
import { ProductGrid } from "@/components/store/product-card";
import { Reveal } from "@/components/motion/reveal";
import { SectionHeading } from "@/components/ui/misc";
import { TruckIcon, ShieldIcon, SparkIcon } from "@/components/store/icons";
import { TEXTURE_LABELS } from "@/lib/constants";
import { centsToInput } from "@/lib/money";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found" };
  const description = p.seoDescription || p.shortDescription || p.description.slice(0, 160);
  return {
    title: p.seoTitle || p.name,
    description,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { title: p.seoTitle || p.name, description, type: "website", images: p.images.slice(0, 1).map((i) => ({ url: i.url, width: i.width, height: i.height, alt: i.alt })) },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const related = await getRelatedProducts(product);
  const variants = product.variants.map((v) => ({
    id: v.id, sku: v.sku, lengthInches: v.lengthInches, colour: v.colour, bundleSize: v.bundleSize, label: v.label,
    priceCents: v.priceCents, compareAtPriceCents: v.compareAtPriceCents, available: product.isAvailable ? Math.max(0, v.stockOnHand - v.reserved) : 0,
  }));
  const totalAvailable = variants.reduce((s, v) => s + v.available, 0);
  const lengths = [...new Set(variants.map((v) => v.lengthInches).filter(Boolean))] as number[];
  const prices = variants.map((v) => v.priceCents);
  const base = process.env.APP_URL || "http://localhost:3000";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.shortDescription || product.description.slice(0, 300),
    image: product.images.map((i) => (i.url.startsWith("http") ? i.url : `${base}${i.url}`)),
    sku: variants[0]?.sku,
    brand: { "@type": "Brand", name: "Queen of the Crown" },
    category: product.category.name,
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "ZAR",
      lowPrice: centsToInput(Math.min(...prices)),
      highPrice: centsToInput(Math.max(...prices)),
      offerCount: variants.length,
      availability: totalAvailable > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${base}/products/${product.slug}`,
    },
  };

  const specs = [
    ["Texture", TEXTURE_LABELS[product.texture]],
    ["Category", product.category.name],
    product.origin && ["Origin", product.origin],
    product.hairType && ["Hair type", product.hairType],
    lengths.length > 0 && ["Lengths", `${Math.min(...lengths)}" – ${Math.max(...lengths)}"`],
    variants[0]?.colour && ["Colour", [...new Set(variants.map((v) => v.colour).filter(Boolean))].join(", ")],
  ].filter(Boolean) as [string, string][];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="container-luxe py-8 sm:py-12">
        <nav aria-label="Breadcrumb" className="mb-6 text-xs uppercase tracking-[0.18em] text-muted">
          <Link href="/" className="hover:text-gold-deep">Home</Link><span className="mx-2">/</span>
          <Link href={`/shop?category=${product.category.slug}`} className="hover:text-gold-deep">{product.category.name}</Link><span className="mx-2">/</span>
          <span aria-current="page" className="text-ink">{product.name}</span>
        </nav>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <ProductGallery images={product.images} name={product.name} />
          <div className="lg:sticky lg:top-28 lg:self-start">
            <p className="eyebrow mb-3">{TEXTURE_LABELS[product.texture]}{product.origin ? ` · ${product.origin}` : ""}</p>
            <h1 className="text-4xl leading-tight sm:text-5xl">{product.name}</h1>
            {product.shortDescription && <p className="mt-4 text-lg leading-relaxed text-muted">{product.shortDescription}</p>}
            <div className="divider-gold my-8" />
            <AddToCart product={{ name: product.name, slug: product.slug, image: product.images[0]?.url ?? null, isAvailable: product.isAvailable }} variants={variants} />
            <ul className="mt-8 grid gap-3 border-y border-sand py-6 text-sm sm:grid-cols-3">
              <li className="flex items-center gap-2"><SparkIcon className="h-5 w-5 text-gold-deep" /> 100% human hair</li>
              <li className="flex items-center gap-2"><TruckIcon className="h-5 w-5 text-gold-deep" /> Delivery across SA</li>
              <li className="flex items-center gap-2"><ShieldIcon className="h-5 w-5 text-gold-deep" /> Pay after confirmation</li>
            </ul>
            <div className="mt-6 divide-y divide-sand">
              <details className="group py-4" open>
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-[0.2em]">Description <span className="transition-transform group-open:rotate-45">+</span></summary>
                <div className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted">{product.description}</div>
              </details>
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-[0.2em]">Hair details <span className="transition-transform group-open:rotate-45">+</span></summary>
                <dl className="mt-4 grid grid-cols-2 gap-y-2 text-sm">
                  {specs.map(([k, v]) => (<div key={k} className="contents"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>))}
                </dl>
              </details>
              <details className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-[0.2em]">Ordering & delivery <span className="transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-4 text-sm leading-relaxed text-muted">Place your order request online — no payment is taken on the website. Our team will contact you to confirm stock, delivery and payment details. Delivery is available to all nine provinces. See <Link href="/shipping-returns" className="underline">delivery & returns</Link>.</p>
              </details>
            </div>
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <section className="border-t border-sand bg-cream/50 py-20">
          <div className="container-luxe">
            <Reveal><SectionHeading eyebrow="Complete the look" title="You May Also Love" /></Reveal>
            <Reveal delay={0.1}><ProductGrid products={related} /></Reveal>
          </div>
        </section>
      )}
    </>
  );
}
