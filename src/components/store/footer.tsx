import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { NewsletterForm } from "./newsletter-form";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from "./icons";

interface FooterProps {
  categories: { name: string; slug: string }[];
  social: { instagramUrl?: string | null; tiktokUrl?: string | null; facebookUrl?: string | null; whatsappNumber?: string | null };
  contact: { email?: string | null; phone?: string | null };
}

export function Footer({ categories, social, contact }: FooterProps) {
  const wa = social.whatsappNumber?.replace(/[^\d]/g, "");
  const links = [
    social.instagramUrl && { href: social.instagramUrl, label: "Instagram", Icon: InstagramIcon },
    social.tiktokUrl && { href: social.tiktokUrl, label: "TikTok", Icon: TikTokIcon },
    social.facebookUrl && { href: social.facebookUrl, label: "Facebook", Icon: FacebookIcon },
    wa && { href: `https://wa.me/${wa}`, label: "WhatsApp", Icon: WhatsAppIcon },
  ].filter(Boolean) as { href: string; label: string; Icon: typeof InstagramIcon }[];

  return (
    <footer className="relative overflow-hidden bg-onyx text-ivory/80">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-plum/40 blur-3xl" aria-hidden="true" />
      <div className="container-luxe relative grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
        <div className="space-y-5">
          <Logo light />
          <p className="max-w-xs text-sm leading-relaxed text-ivory/60">Luxury virgin hair, wigs and bundles for queens across South Africa. Crafted to be worn with confidence.</p>
          {links.length > 0 && (
            <ul className="flex gap-3">
              {links.map(({ href, label, Icon }) => (
                <li key={label}>
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`Queen of the Crown on ${label}`} className="flex h-10 w-10 items-center justify-center rounded-full border border-ivory/20 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold hover:text-gold">
                    <Icon className="h-4 w-4" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h2 className="eyebrow mb-4 text-gold-light">Shop</h2>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="hover:text-gold-light" href="/shop">All products</Link></li>
            {categories.slice(0, 7).map((c) => (
              <li key={c.slug}><Link className="hover:text-gold-light" href={`/shop?category=${c.slug}`}>{c.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="eyebrow mb-4 text-gold-light">Customer care</h2>
          <ul className="space-y-2.5 text-sm">
            <li><Link className="hover:text-gold-light" href="/track">Track your order</Link></li>
            <li><Link className="hover:text-gold-light" href="/account">My account</Link></li>
            <li><Link className="hover:text-gold-light" href="/shipping-returns">Delivery & returns</Link></li>
            <li><Link className="hover:text-gold-light" href="/about">Our story</Link></li>
            <li><Link className="hover:text-gold-light" href="/contact">Contact us</Link></li>
            <li><Link className="hover:text-gold-light" href="/privacy">Privacy policy (POPIA)</Link></li>
            <li><Link className="hover:text-gold-light" href="/terms">Terms of sale</Link></li>
          </ul>
        </div>
        <div className="space-y-4">
          <h2 className="eyebrow text-gold-light">Join the royal family</h2>
          <p className="text-sm text-ivory/60">New arrivals, styling tips and members-only offers. No spam, unsubscribe anytime.</p>
          <NewsletterForm />
          {(contact.email || contact.phone) && (
            <p className="pt-2 text-sm text-ivory/60">
              {contact.email && <a className="hover:text-gold-light" href={`mailto:${contact.email}`}>{contact.email}</a>}
              {contact.email && contact.phone && <span className="mx-2">·</span>}
              {contact.phone && <a className="hover:text-gold-light" href={`tel:${contact.phone.replace(/\s/g, "")}`}>{contact.phone}</a>}
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-ivory/10">
        <div className="container-luxe flex flex-col items-center justify-between gap-2 py-6 text-xs text-ivory/50 sm:flex-row">
          <p>© {new Date().getFullYear()} Queen of the Crown. All rights reserved.</p>
          <p>Prices in South African Rand (ZAR) · Orders are requests — no online payment taken</p>
        </div>
      </div>
    </footer>
  );
}
