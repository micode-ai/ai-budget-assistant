-- Cleared mark: the user ticked the expense after matching it with the bank (ABA-944).
ALTER TABLE "expenses" ADD COLUMN "is_cleared" BOOLEAN NOT NULL DEFAULT false;
