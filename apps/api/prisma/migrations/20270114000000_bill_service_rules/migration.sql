-- ABA-1091: the service a user chose for a bill, and for the other bills of its supplier
CREATE TABLE "bill_service_rules" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bill_service_rules_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "bill_service_rules_account_id_key_key" ON "bill_service_rules"("account_id", "key");

ALTER TABLE "bill_service_rules" ADD CONSTRAINT "bill_service_rules_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
