-- AlterTable
ALTER TABLE "utility_readings" ADD COLUMN "period_start" DATE,
ADD COLUMN "period_end" DATE,
ADD COLUMN "meter_from" DECIMAL(14,3),
ADD COLUMN "meter_to" DECIMAL(14,3),
ADD COLUMN "fixed_cost" DECIMAL(12,2),
ADD COLUMN "bill" JSONB;
