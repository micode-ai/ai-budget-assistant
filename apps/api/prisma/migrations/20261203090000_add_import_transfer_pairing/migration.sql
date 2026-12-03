-- AlterTable
ALTER TABLE "account_transfers" ADD COLUMN "import_batch_id" TEXT,
ADD COLUMN "superseded_rows" JSONB;

-- CreateIndex
CREATE INDEX "account_transfers_import_batch_id_idx" ON "account_transfers"("import_batch_id");

-- AddForeignKey
ALTER TABLE "account_transfers" ADD CONSTRAINT "account_transfers_import_batch_id_fkey" FOREIGN KEY ("import_batch_id") REFERENCES "import_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
