-- CreateTable
CREATE TABLE "transaction_comments" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "author_user_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transaction_comments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "transaction_comments_thread_idx" ON "transaction_comments"("account_id", "entity_type", "entity_id", "created_at");

-- AddForeignKey
ALTER TABLE "transaction_comments" ADD CONSTRAINT "transaction_comments_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_comments" ADD CONSTRAINT "transaction_comments_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
