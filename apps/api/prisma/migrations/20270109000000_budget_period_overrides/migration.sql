-- CreateTable
CREATE TABLE "budget_period_overrides" (
    "id" TEXT NOT NULL,
    "budget_id" TEXT NOT NULL,
    "period_start" DATE NOT NULL,
    "period" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "note" VARCHAR(200),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_period_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "budget_period_overrides_budget_id_period_start_key" ON "budget_period_overrides"("budget_id", "period_start");

-- AddForeignKey
ALTER TABLE "budget_period_overrides" ADD CONSTRAINT "budget_period_overrides_budget_id_fkey" FOREIGN KEY ("budget_id") REFERENCES "budgets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
