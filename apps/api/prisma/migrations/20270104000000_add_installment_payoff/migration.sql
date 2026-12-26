ALTER TABLE "installment_payments"
  ADD COLUMN "payoff_id" TEXT,
  ADD COLUMN "payoff_amount" DECIMAL(12,2),
  ADD COLUMN "payoff_linked" BOOLEAN NOT NULL DEFAULT false;
