import Link from "next/link";
import { KineticHero } from "@/components/immersive/kinetic-hero";
import { StepInside } from "@/components/immersive/step-inside";
import { HairWall } from "@/components/immersive/hair-wall";
import { BigMarquee } from "@/components/immersive/big-marquee";
import { ImageReveal } from "@/components/immersive/image-reveal";
import { OutlineTitle } from "@/components/immersive/outline-title";
import { Magnetic } from "@/components/immersive/magnetic";
import { ProductGrid } from "@/components/store/product-card";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { ButtonLink } from "@/components/ui/button";
import { Testimonials } from "@/components/store/testimonials";
import { NewsletterForm } from "@/components/store/newsletter-form";
import { ArrowRight, HeartIcon, ShieldIcon, SparkIcon, TruckIcon } from "@/components/store/icons";
import { getActiveTestimonials, getFacets, getHomeCollections } from "@/server/services/catalog";
import { getSettings } from "@/server/services/settings";
import { formatZAR } from "@/lib/money";
import { DEFAULT_STORE_PHOTOS } from "@/lib/store-photos";

export default async function HomePage() {
  const [{ featured, bestSellers, newArrivals }, facets, testimonials, settings] = await Promise.all([getHomeCollections(), getFacets(), getActiveTestimonials(), getSettings()]);

  const boutique = settings.boutiqueImageUrl ? { url: settings.boutiqueImageUrl, alt: "Inside the Queen of the Crown boutique", credit: null } : DEFAULT_STORE_PHOTOS.boutique;
  const heroImage = settings.heroImageUrl ? { url: settings.heroImageUrl, alt: "Queen of the Crown luxury hair" } : { url: boutique.url, alt: boutique.alt };
  const story = settings.storyImageUrl ? { url: settings.storyImageUrl, alt: "Queen of the Crown" } : newArrivals[0]?.images[0] ? { url: newArrivals[0].images[0].url, alt: newArrivals[0].images[0].alt } : null;
  const wall = [...featured, ...bestSellers.filter((b) => !featured.some((f) => f.id === b.id))].slice(0, 8);
  const promo = bestSellers[1]?.images[0] ?? featured[1]?.images[0];

  const trust = [
    { Icon: SparkIcon, title: "100% virgin hair", text: "Cuticle-aligned, hand-inspected" },
    { Icon: TruckIcon, title: "Nationwide delivery", text: settings.freeDeliveryThresholdCents ? `Free over ${formatZAR(settings.freeDeliveryThresholdCents, { showCents: false })}` : "All 9 provinces" },
    { Icon: ShieldIcon, title: "No upfront payment", text: "We confirm every order personally" },
    { Icon: HeartIcon, title: "Personal styling advice", text: "Ask us about texture & length" },
  ];

  return (
    <>
      <KineticHero image={heroImage} headline={settings.heroHeadline} subheadline={settings.heroSubheadline} />

      <BigMarquee words={["Straight", "Body Wave", "Deep Wave", "Water Wave", "Curly", "Frontals", "Closures", "Wigs"]} />

      <StepInside image={{ url: boutique.url, alt: boutique.alt }} credit={boutique.credit} />

      <section aria-label="Why shop with us" className="border-y border-sand bg-white">
        <Stagger className="container-luxe grid grid-cols-2 gap-6 py-8 lg:grid-cols-4">
          {trust.map(({ Icon, title, text }) => (
            <StaggerItem key={title} className="flex items-start gap-3">
              <Icon className="mt-0.5 h-6 w-6 shrink-0 text-gold-deep" />
              <div><p className="text-xs font-semibold uppercase tracking-[0.16em]">{title}</p><p className="mt-1 text-xs text-muted">{text}</p></div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* Textures — each tile unveils like a display case being lit */}
      <section className="overflow-hidden py-24 sm:py-32" aria-label="Shop by texture">
        <div className="container-luxe">
          <OutlineTitle outline="Textures" eyebrow="Find your texture" title="Shop by Category" />
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {facets.categories.map((c, i) => (
              <Link key={c.id} href={`/shop?category=${c.slug}`} data-cursor="Shop" className={`group relative block ${i % 2 === 1 ? "lg:mt-16" : ""}`}>
                {c.imageUrl && <ImageReveal src={c.imageUrl} alt="" className="aspect-[3/4]" sizes="(min-width:1024px) 25vw, 50vw" from={i % 2 ? "right" : "bottom"} parallax={8} />}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-onyx/70 via-transparent to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-ivory">
                  <h3 className="font-display text-2xl sm:text-3xl">{c.name}</h3>
                  <p className="mt-1 flex items-center gap-2 text-[0.62rem] uppercase tracking-[0.22em] text-champagne">
                    {c._count.products} {c._count.products === 1 ? "style" : "styles"} <ArrowRight className="h-3.5 w-3.5 transition-transform duration-500 group-hover:translate-x-2" />
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {wall.length > 0 && <HairWall products={wall} />}

      {/* Bundle promotion */}
      <section className="relative overflow-hidden bg-ivory py-24 sm:py-32" aria-label="Bundle deals">
        <div className="container-luxe grid items-center gap-14 lg:grid-cols-2">
          <Reveal>
            <p className="eyebrow mb-4">Limited bundle deals</p>
            <h2 className="font-display text-5xl leading-[1.02] sm:text-7xl">Fuller installs.<br /><span className="text-gold-gradient shimmer-gold italic">Royal savings.</span></h2>
            <p className="mt-6 max-w-md text-muted">Save up to 18% on matching 3- and 4-bundle sets — everything you need for a full, voluminous sew-in.</p>
            <div className="mt-10"><Magnetic><ButtonLink href="/shop?category=hair-bundles" size="lg">Shop bundle deals</ButtonLink></Magnetic></div>
          </Reveal>
          {promo && <ImageReveal src={promo.url} alt={promo.alt} className="aspect-[4/5] rounded-t-[999px]" sizes="(min-width:1024px) 45vw, 90vw" from="left" />}
        </div>
      </section>

      {bestSellers.length > 0 && (
        <section className="overflow-hidden bg-cream/60 py-24 sm:py-32" aria-label="Best sellers">
          <div className="container-luxe">
            <OutlineTitle outline="Loved" eyebrow="Loved & reordered" title="Best Sellers" />
            <Reveal><ProductGrid products={bestSellers.slice(0, 4)} /></Reveal>
          </div>
        </section>
      )}

      {/* Brand story */}
      <section className="relative overflow-hidden bg-onyx py-24 text-ivory sm:py-32" aria-labelledby="story-h">
        <div className="container-luxe grid items-center gap-14 lg:grid-cols-[1fr_1.1fr]">
          {story && <ImageReveal src={story.url} alt={story.alt} className="aspect-[4/5]" sizes="(min-width:1024px) 40vw, 90vw" parallax={16} />}
          <Reveal delay={0.1}>
            <p className="eyebrow mb-4 text-gold-light">Our story</p>
            <h2 id="story-h" className="text-5xl leading-tight sm:text-6xl">Every woman deserves to wear her crown.</h2>
            <div className="mt-6 space-y-4 leading-relaxed text-ivory/70">
              <p>Queen of the Crown began with a simple belief: luxury hair should feel effortless, look flawless and last. Every bundle, closure and wig is inspected strand by strand before it is placed on our wall.</p>
              <p>Proudly South African, we confirm every order personally and help you choose the right texture, length and density.</p>
            </div>
            <div className="mt-10"><Magnetic><ButtonLink href="/about" variant="light">Read our story</ButtonLink></Magnetic></div>
          </Reveal>
        </div>
      </section>

      {newArrivals.length > 0 && (
        <section className="overflow-hidden py-24 sm:py-32" aria-label="New arrivals">
          <div className="container-luxe">
            <OutlineTitle outline="New in" eyebrow="Just landed" title="New Arrivals" />
            <Reveal><ProductGrid products={newArrivals.slice(0, 4)} /></Reveal>
            <div className="mt-14 text-center"><Magnetic><ButtonLink href="/shop?sort=newest" variant="outline">Shop all new arrivals</ButtonLink></Magnetic></div>
          </div>
        </section>
      )}

      {testimonials.length > 0 && (
        <section className="border-y border-sand bg-white py-24 sm:py-32" aria-label="Testimonials">
          <div className="container-luxe overflow-hidden">
            <OutlineTitle outline="Reviews" eyebrow="Kind words" title="From Our Queens" />
            <Testimonials items={testimonials} />
          </div>
        </section>
      )}

      <section className="bg-gradient-to-r from-plum-deep via-plum to-plum-deep py-24 text-ivory" aria-labelledby="newsletter-heading">
        <Reveal className="container-luxe max-w-2xl text-center">
          <p className="eyebrow mb-3 text-gold-light">The Royal List</p>
          <h2 id="newsletter-heading" className="text-4xl sm:text-6xl">Be first to every new drop</h2>
          <p className="mx-auto mt-4 max-w-md text-ivory/70">Early access to new textures, restocks and members-only offers.</p>
          <div className="mx-auto mt-8 max-w-md"><NewsletterForm /></div>
        </Reveal>
      </section>
    </>
  );
}
