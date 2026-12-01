CREATE TABLE "scheduled_chart_digests" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "chart_type" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "cadence" TEXT NOT NULL,
    "day" INTEGER NOT NULL,
    "hour" INTEGER NOT NULL,
    "last_sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "scheduled_chart_digests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "scheduled_chart_digests_user_id_chart_type_key" ON "scheduled_chart_digests"("user_id", "chart_type");
CREATE INDEX "scheduled_chart_digests_user_id_idx" ON "scheduled_chart_digests"("user_id");
ALTER TABLE "scheduled_chart_digests" ADD CONSTRAINT "scheduled_chart_digests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
