import { requireStaff } from "@/server/auth/session";
import { getSettings } from "@/server/services/settings";
import { PageHeader } from "@/components/admin/admin-shell";
import { SettingsForm } from "@/components/admin/settings-form";
import { centsToInput } from "@/lib/money";

export const metadata = { title: "Store settings" };

export default async function SettingsPage() {
  await requireStaff("settings:write");
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Store settings" description="Changes apply to the live store immediately." />
      <SettingsForm
        s={{
          deliveryFee: centsToInput(s.deliveryFeeCents), freeDeliveryThreshold: s.freeDeliveryThresholdCents !== null ? centsToInput(s.freeDeliveryThresholdCents) : "",
          defaultLowStockThreshold: String(s.defaultLowStockThreshold), orderNotificationEmail: s.orderNotificationEmail ?? "", contactEmail: s.contactEmail ?? "",
          contactPhone: s.contactPhone ?? "", whatsappNumber: s.whatsappNumber ?? "", heroHeadline: s.heroHeadline, heroSubheadline: s.heroSubheadline,
          announcement: s.announcement ?? "", instagramUrl: s.instagramUrl ?? "", tiktokUrl: s.tiktokUrl ?? "", facebookUrl: s.facebookUrl ?? "",
          orderInstructions: s.orderInstructions ?? "", heroImageUrl: s.heroImageUrl ?? "", boutiqueImageUrl: s.boutiqueImageUrl ?? "", storyImageUrl: s.storyImageUrl ?? "",
        }}
      />
    </>
  );
}
