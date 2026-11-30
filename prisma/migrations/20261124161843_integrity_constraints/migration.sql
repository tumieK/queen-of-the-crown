-- Integrity guarantees enforced by PostgreSQL itself (defence in depth).
ALTER TABLE "ProductVariant"
  ADD CONSTRAINT "variant_stock_non_negative" CHECK ("stockOnHand" >= 0),
  ADD CONSTRAINT "variant_reserved_non_negative" CHECK ("reserved" >= 0),
  ADD CONSTRAINT "variant_reserved_lte_on_hand" CHECK ("reserved" <= "stockOnHand"),
  ADD CONSTRAINT "variant_price_non_negative" CHECK ("priceCents" >= 0),
  ADD CONSTRAINT "variant_low_stock_non_negative" CHECK ("lowStockThreshold" >= 0);

ALTER TABLE "OrderItem"
  ADD CONSTRAINT "order_item_quantity_positive" CHECK ("quantity" > 0),
  ADD CONSTRAINT "order_item_price_non_negative" CHECK ("unitPriceCents" >= 0);

ALTER TABLE "Order"
  ADD CONSTRAINT "order_totals_non_negative" CHECK ("subtotalCents" >= 0 AND "deliveryFeeCents" >= 0 AND "discountCents" >= 0 AND "totalCents" >= 0);

ALTER TABLE "Testimonial"
  ADD CONSTRAINT "testimonial_rating_range" CHECK ("rating" BETWEEN 1 AND 5);

-- Fast case-insensitive product search
CREATE INDEX "Product_name_lower_idx" ON "Product" (lower("name"));
