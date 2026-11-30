import type { Metadata } from "next";
import { ProsePage } from "@/components/store/prose-page";
import { ButtonLink } from "@/components/ui/button";
export const metadata: Metadata = { title: "Our Story", description: "Queen of the Crown — luxury virgin hair, wigs and bundles for South African queens." };
export default function AboutPage() {
  return (
    <ProsePage eyebrow="Our story" title="Every woman deserves her crown">
      <p className="font-display text-2xl leading-snug text-onyx">Queen of the Crown began with a simple belief: luxury hair should feel effortless, look flawless and last.</p>
      <p>We source premium virgin human hair and inspect every bundle, closure, frontal and wig before it reaches you. Our textures — from silky straight to defined deep wave and bouncy curls — are chosen to blend beautifully, hold their pattern and be styled just like your own hair.</p>
      <h2>Personal service, every time</h2>
      <p>Every order is personally confirmed by our team. We&apos;ll help you choose the right texture, length and density, and arrange delivery anywhere in South Africa.</p>
      <h2>Our promise</h2>
      <ul><li>100% human hair, hand-inspected</li><li>Honest descriptions and transparent pricing in Rand</li><li>Friendly guidance before and after your purchase</li></ul>
      <div className="pt-6"><ButtonLink href="/shop" variant="gold">Shop the collection</ButtonLink></div>
    </ProsePage>
  );
}
