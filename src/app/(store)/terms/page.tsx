import type { Metadata } from "next";
import { ProsePage } from "@/components/store/prose-page";
export const metadata: Metadata = { title: "Terms of Sale" };
export default function TermsPage() {
  return (
    <ProsePage eyebrow="Legal" title="Terms of sale">
      <ul>
        <li>All prices are in South African Rand (ZAR).</li>
        <li>Orders placed on this website are requests. A contract of sale is formed only when we confirm your order and payment has been arranged.</li>
        <li>Stock is reserved for your order while we confirm it. Unconfirmed orders may be cancelled after reasonable attempts to contact you.</li>
        <li>Product images are illustrative; natural hair may vary slightly in tone and pattern.</li>
        <li>See our delivery & returns policy for delivery fees and return conditions.</li>
      </ul>
      <p className="text-sm text-muted">Note to store owner: please have these terms reviewed before launch.</p>
    </ProsePage>
  );
}
