import "server-only";
import type { PaymentProvider } from "./types";
import { orderRequestProvider } from "./providers/order-request";

const providers: Record<string, PaymentProvider> = {
  [orderRequestProvider.id]: orderRequestProvider,
  // payfast: payfastProvider,   <- future
  // paystack: paystackProvider, <- future
};

export function getPaymentProvider(id = "order_request"): PaymentProvider {
  const p = providers[id];
  if (!p) throw new Error(`Unknown payment provider: ${id}`);
  return p;
}

export function activePaymentProvider(): PaymentProvider {
  return getPaymentProvider(process.env.PAYMENT_PROVIDER || "order_request");
}

export type { PaymentProvider } from "./types";
