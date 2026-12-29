-- CreateTable
CREATE TABLE "installment_payment_bills" (
    "payment_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "reading" JSONB,
    "mime_type" TEXT,
    "data" BYTEA,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "installment_payment_bills_pkey" PRIMARY KEY ("payment_id")
);

-- AddForeignKey
ALTER TABLE "installment_payment_bills" ADD CONSTRAINT "installment_payment_bills_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "installment_payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
