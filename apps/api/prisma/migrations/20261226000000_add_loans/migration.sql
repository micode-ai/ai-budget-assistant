-- Bank loans and mortgages; the amortisation schedule is computed on the device, not stored.
CREATE TABLE "loans" (
  "id" TEXT NOT NULL,
  "account_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "principal" DECIMAL(14,2) NOT NULL,
  "currency_code" TEXT NOT NULL,
  "annual_rate" DECIMAL(6,3) NOT NULL,
  "term_months" INTEGER NOT NULL,
  "start_date" DATE NOT NULL,
  "payment_day" INTEGER NOT NULL,
  "rate_type" TEXT NOT NULL DEFAULT 'fixed',
  "match_text" TEXT,
  "balance_override" DECIMAL(14,2),
  "balance_as_of" DATE,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "loans_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "loans_account_id_idx" ON "loans"("account_id");

ALTER TABLE "loans" ADD CONSTRAINT "loans_account_id_fkey"
  FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
