-- The day of month a tracked subscription is charged on (kept through shorter months).
ALTER TABLE "user_subscriptions" ADD COLUMN "renewal_day" INTEGER;
