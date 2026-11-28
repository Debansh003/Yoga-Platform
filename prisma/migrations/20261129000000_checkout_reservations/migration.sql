ALTER TABLE "Payment"
ADD COLUMN "checkoutKey" TEXT,
ADD COLUMN "checkoutReceipt" TEXT;

CREATE UNIQUE INDEX "Payment_checkoutKey_key" ON "Payment"("checkoutKey");
CREATE UNIQUE INDEX "Payment_checkoutReceipt_key" ON "Payment"("checkoutReceipt");
