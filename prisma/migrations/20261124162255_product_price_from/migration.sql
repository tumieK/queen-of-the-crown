-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "priceFromCents" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Product_priceFromCents_idx" ON "Product"("priceFromCents");
