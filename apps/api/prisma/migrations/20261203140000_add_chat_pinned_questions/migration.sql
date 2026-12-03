-- CreateTable
CREATE TABLE "chat_pinned_questions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_pinned_questions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "chat_pinned_questions_user_id_text_key" ON "chat_pinned_questions"("user_id", "text");

-- CreateIndex
CREATE INDEX "chat_pinned_questions_user_id_created_at_idx" ON "chat_pinned_questions"("user_id", "created_at");

-- AddForeignKey
ALTER TABLE "chat_pinned_questions" ADD CONSTRAINT "chat_pinned_questions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
