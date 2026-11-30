import type { Metadata } from "next";
import { ProsePage } from "@/components/store/prose-page";
export const metadata: Metadata = { title: "Privacy Policy" };
export default function PrivacyPage() {
  return (
    <ProsePage eyebrow="Legal" title="Privacy policy">
      <p>We respect your privacy and process personal information in line with the Protection of Personal Information Act (POPIA).</p>
      <h2>What we collect</h2>
      <ul><li>Your name, email address, phone number and delivery address when you place an order or create an account.</li><li>Order history and communication preferences.</li><li>We never collect or store card numbers or banking passwords.</li></ul>
      <h2>How we use it</h2>
      <ul><li>To confirm, fulfil and deliver your orders and contact you about them.</li><li>To send newsletters only if you subscribe — unsubscribe anytime.</li></ul>
      <h2>Security</h2>
      <p>Passwords are stored using strong one-way hashing (Argon2id). Access to customer data is restricted to authorised staff and all administrative activity is logged. Analytics tools, if enabled, receive only anonymous usage data — never your personal details.</p>
      <h2>Your rights</h2>
      <p>You may request access to, correction of, or deletion of your personal information by contacting us.</p>
      <p className="text-sm text-muted">Note to store owner: have this policy reviewed and add your Information Officer details before launch.</p>
    </ProsePage>
  );
}
