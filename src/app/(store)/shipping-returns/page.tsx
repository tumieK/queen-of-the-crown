import type { Metadata } from "next";
import { ProsePage } from "@/components/store/prose-page";
import { getSettings } from "@/server/services/settings";
import { formatZAR } from "@/lib/money";
export const metadata: Metadata = { title: "Delivery & Returns" };
export default async function ShippingPage() {
  const s = await getSettings();
  return (
    <ProsePage eyebrow="Customer care" title="Delivery & returns">
      <h2>How ordering works</h2>
      <p>When you submit an order on our website, it is an <strong>order request</strong>. No payment is taken online. We reserve your items and contact you to confirm availability, delivery and payment. Your order is dispatched once payment has been arranged and confirmed.</p>
      <h2>Delivery</h2>
      <ul>
        <li>We deliver to all nine provinces in South Africa.</li>
        <li>Standard delivery fee: {formatZAR(s.deliveryFeeCents)}{s.freeDeliveryThresholdCents ? `, free on orders of ${formatZAR(s.freeDeliveryThresholdCents)} or more` : ""}.</li>
        <li>Tracking details are shared once your order has shipped.</li>
      </ul>
      <h2>Returns</h2>
      <p>For hygiene reasons, hair that has been opened, unbundled, worn, cut, coloured or chemically treated cannot be returned. Unopened items in their original packaging may be returned within 7 days of delivery. If your item arrives damaged or incorrect, contact us within 48 hours. Your rights under the Consumer Protection Act are not affected.</p>
      <p className="text-sm text-muted">Note to store owner: please review this policy with your own terms before launch.</p>
    </ProsePage>
  );
}
