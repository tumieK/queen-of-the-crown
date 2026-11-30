import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource-variable/manrope";
import "./globals.css";
import { MotionProvider } from "@/components/motion/motion-provider";
import { Analytics } from "@/components/analytics";

const APP_URL = process.env.APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: { default: "Queen of the Crown — Luxury Hair, Wigs & Bundles in South Africa", template: "%s | Queen of the Crown" },
  description: "Shop luxury 100% virgin human hair bundles, HD lace wigs, closures and frontals. Straight, body wave, deep wave, water wave and curly textures, delivered across South Africa.",
  applicationName: "Queen of the Crown",
  keywords: ["hair bundles South Africa", "HD lace wigs", "virgin hair", "body wave", "deep wave", "closures", "frontals", "weaves Johannesburg"],
  openGraph: { type: "website", siteName: "Queen of the Crown", locale: "en_ZA", images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Queen of the Crown — luxury hair" }] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#120d10", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en-ZA" suppressHydrationWarning>
      <head>
        {/* Returning visitors (this session) or reduced-motion users skip the door-opening intro. Runs before first paint. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `try{if(sessionStorage.getItem("qotc_entered")||matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("qotc-entered")}catch(e){document.documentElement.classList.add("qotc-entered")}` }} />
        <noscript><style>{`.qotc-preloader{display:none!important}[style*="opacity:0"]{opacity:1!important}[style*="transform"]{transform:none!important}[style*="clip-path"]{clip-path:none!important}`}</style></noscript>
      </head>
      <body>
        <a href="#main" className="sr-only z-[100] bg-onyx px-4 py-2 text-ivory focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
        <MotionProvider nonce={nonce}>{children}</MotionProvider>
        <Analytics nonce={nonce} />
      </body>
    </html>
  );
}
