ALTER TABLE "import_batches" ADD COLUMN "group_id" TEXT;

CREATE INDEX "import_batches_group_id_idx" ON "import_batches"("group_id");
