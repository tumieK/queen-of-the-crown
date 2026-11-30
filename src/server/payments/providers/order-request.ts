import type { PaymentProvider } from "../types";

/** v1 behaviour: the order is a request; the business arranges payment offline. */
export const orderRequestProvider: PaymentProvider = {
  id: "order_request",
  displayName: "Order request (no online payment)",
  collectsPayment: false,
  async initiate() {
    return { kind: "none", message: "No payment has been taken. Our team will contact you to arrange payment and delivery." };
  },
};
