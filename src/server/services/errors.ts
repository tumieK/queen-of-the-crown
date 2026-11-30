/** Errors whose message is safe to show to end users. */
export class UserFacingError extends Error {
  constructor(message: string, public readonly fields?: Record<string, string>) {
    super(message);
    this.name = "UserFacingError";
  }
}

export class InsufficientStockError extends UserFacingError {
  constructor(public readonly variantId: string, public readonly available: number, label = "an item") {
    super(available > 0 ? `Only ${available} of ${label} available.` : `Sorry, ${label} is out of stock.`);
    this.name = "InsufficientStockError";
  }
}
