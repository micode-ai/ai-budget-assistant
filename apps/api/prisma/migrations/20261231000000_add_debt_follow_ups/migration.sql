-- CreateTable
CREATE TABLE "debt_follow_ups" (
    "id" TEXT NOT NULL,
    "debt_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "snoozed_until" DATE,
    "muted" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "debt_follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "debt_follow_ups_debt_id_key" ON "debt_follow_ups"("debt_id");

-- CreateIndex
CREATE INDEX "debt_follow_ups_account_id_idx" ON "debt_follow_ups"("account_id");

-- CreateIndex
CREATE INDEX "debt_follow_ups_snoozed_until_idx" ON "debt_follow_ups"("snoozed_until");

-- AddForeignKey
ALTER TABLE "debt_follow_ups" ADD CONSTRAINT "debt_follow_ups_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
