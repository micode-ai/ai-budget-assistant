-- AlterTable
ALTER TABLE "chat_messages" ADD COLUMN "tool_name" TEXT;

-- CreateTable
CREATE TABLE "chat_message_feedback" (
    "id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "conversation_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "rating" TEXT NOT NULL,
    "reason" TEXT,
    "comment" TEXT,
    "tool_names" TEXT[],
    "locale" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chat_message_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "chat_message_feedback_message_id_user_id_key" ON "chat_message_feedback"("message_id", "user_id");

-- CreateIndex
CREATE INDEX "chat_message_feedback_rating_created_at_idx" ON "chat_message_feedback"("rating", "created_at");

-- AddForeignKey
ALTER TABLE "chat_message_feedback" ADD CONSTRAINT "chat_message_feedback_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "chat_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
