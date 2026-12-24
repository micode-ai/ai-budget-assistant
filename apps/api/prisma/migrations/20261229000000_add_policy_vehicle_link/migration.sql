-- AlterTable
ALTER TABLE "user_subscriptions" ADD COLUMN "vehicle_id" TEXT;

-- CreateIndex
CREATE INDEX "user_subscriptions_vehicle_id_idx" ON "user_subscriptions"("vehicle_id");

-- AddForeignKey
ALTER TABLE "user_subscriptions" ADD CONSTRAINT "user_subscriptions_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
