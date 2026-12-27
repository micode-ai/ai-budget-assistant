ALTER TABLE "vehicles" ADD COLUMN "archived_at" TIMESTAMP(3),
ADD COLUMN "sold_at" DATE,
ADD COLUMN "sale_price" DECIMAL(12,2),
ADD COLUMN "sale_currency_code" TEXT;

ALTER TABLE "pets" ADD COLUMN "archived_at" TIMESTAMP(3);
