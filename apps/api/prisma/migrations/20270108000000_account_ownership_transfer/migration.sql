ALTER TABLE "accounts" ADD COLUMN "pending_owner_id" TEXT;
ALTER TABLE "accounts" ADD COLUMN "pending_owner_requested_at" TIMESTAMP(3);
ALTER TYPE "FeedEventType" ADD VALUE 'OWNERSHIP_TRANSFERRED';
