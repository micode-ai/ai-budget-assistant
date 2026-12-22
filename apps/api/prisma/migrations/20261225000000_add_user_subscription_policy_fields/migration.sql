-- Insurance policy fields on tracked subscriptions; all nullable, existing rows stay plain subscriptions.
ALTER TABLE "user_subscriptions"
  ADD COLUMN "policy_type" TEXT,
  ADD COLUMN "policy_number" TEXT,
  ADD COLUMN "policy_renewal_date" DATE;
