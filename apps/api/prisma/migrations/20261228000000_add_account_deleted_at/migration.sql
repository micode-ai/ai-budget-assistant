-- AlterTable
ALTER TABLE "accounts" ADD COLUMN "deleted_at" TIMESTAMP(3);

-- Accounts deleted before this column existed: `updated_at` is when they were deleted, so a recent
-- deletion stays restorable. Archived trips are left alone: they are listed whatever `is_active` says.
UPDATE "accounts" SET "deleted_at" = "updated_at"
WHERE "is_active" = false AND ("trip_status" IS NULL OR "trip_status" <> 'archived');
