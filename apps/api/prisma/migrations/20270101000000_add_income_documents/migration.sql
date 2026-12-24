-- CreateTable
CREATE TABLE "income_documents" (
    "id" TEXT NOT NULL,
    "income_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "income_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "income_documents_income_id_created_at_idx" ON "income_documents"("income_id", "created_at");

-- AddForeignKey
ALTER TABLE "income_documents" ADD CONSTRAINT "income_documents_income_id_fkey" FOREIGN KEY ("income_id") REFERENCES "incomes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

