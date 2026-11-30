/**
 * Payment provider abstraction.
 *
 * v1 ships ONLY the "order_request" provider: no money is collected online.
 * To add PayFast / Paystack / Yoco / Peach Payments / EFT later, implement
 * `PaymentProvider` in ./providers/<name>.ts and register it in ./index.ts.
 *
 * Golden rules for future providers:
 *  - Never mark an order PAID from a browser redirect or client-side callback.
 *  - Only `verifyPayment` / `handleWebhook` (server-side, signature-checked,
 *    and re-queried against the provider API) may record a SUCCEEDED transaction.
 *  - Amounts are integer cents; always compare the verified amount to Order.totalCents.
 *  - Webhooks must be idempotent (PaymentTransaction has a unique (provider, providerReference)).
 */
export interface PaymentOrderContext {
  orderId: string;
  reference: string;
  amountCents: number;
  currency: "ZAR";
  customerEmail: string;
  customerName: string;
  returnUrl: string;
  cancelUrl: string;
  notifyUrl: string;
}

export type InitiationResult =
  | { kind: "none"; message: string } // no online step (order request)
  | { kind: "redirect"; url: string; providerReference: string }
  | { kind: "instructions"; html: string; providerReference: string }; // e.g. EFT banking details

export interface VerificationResult {
  status: "SUCCEEDED" | "PENDING" | "FAILED" | "CANCELLED";
  providerReference: string;
  amountCents: number;
  raw: unknown;
}

export interface PaymentProvider {
  readonly id: string;
  readonly displayName: string;
  /** true if this provider collects money online */
  readonly collectsPayment: boolean;
  initiate(ctx: PaymentOrderContext): Promise<InitiationResult>;
  /** Server-to-server verification with the provider. */
  verifyPayment?(providerReference: string): Promise<VerificationResult>;
  /** Validate signature + source, then return a verification result. */
  handleWebhook?(request: Request): Promise<VerificationResult>;
  refund?(providerReference: string, amountCents: number): Promise<{ ok: boolean; raw: unknown }>;
}
