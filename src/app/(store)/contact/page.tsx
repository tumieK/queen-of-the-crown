import type { Metadata } from "next";
import { ProsePage } from "@/components/store/prose-page";
import { getSettings } from "@/server/services/settings";
export const metadata: Metadata = { title: "Contact us" };
export default async function ContactPage() {
  const s = await getSettings();
  const wa = s.whatsappNumber?.replace(/[^\d]/g, "");
  return (
    <ProsePage eyebrow="Customer care" title="We'd love to hear from you">
      <p>Questions about textures, lengths, an order or delivery? Our team is here to help.</p>
      <ul>
        {s.contactEmail && <li>Email: <a href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a></li>}
        {s.contactPhone && <li>Phone: <a href={`tel:${s.contactPhone.replace(/\s/g, "")}`}>{s.contactPhone}</a></li>}
        {wa && <li>WhatsApp: <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">Chat with us</a></li>}
      </ul>
      <p>For order queries, please include your order reference (e.g. QOC-261124-7KQ4ZP). You can also <a href="/track">track your order online</a>.</p>
    </ProsePage>
  );
}
