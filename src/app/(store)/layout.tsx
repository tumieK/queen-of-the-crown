import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { CartDrawer } from "@/components/cart/cart-drawer";
import { SmoothScroll } from "@/components/immersive/smooth-scroll";
import { Preloader } from "@/components/immersive/preloader";
import { Grain } from "@/components/immersive/grain";
import { Cursor } from "@/components/immersive/cursor";
import { prisma } from "@/server/db";
import { getSettings } from "@/server/services/settings";
import { getCurrentUser } from "@/server/auth/session";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [categories, settings, user] = await Promise.all([
    prisma.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { name: true, slug: true } }),
    getSettings(),
    getCurrentUser(),
  ]);
  return (
    <>
      <SmoothScroll />
      <Preloader />
      <Header categories={categories} announcement={settings.announcement} signedIn={!!user} />
      <main id="main" className="min-h-[60vh]">{children}</main>
      <Footer categories={categories} social={settings} contact={{ email: settings.contactEmail, phone: settings.contactPhone }} />
      <CartDrawer />
      <Grain />
      <Cursor />
    </>
  );
}
