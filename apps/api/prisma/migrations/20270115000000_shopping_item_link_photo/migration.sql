-- A product link and one photo per shopping list item.
ALTER TABLE "shopping_list_items" ADD COLUMN "link_url" TEXT,
ADD COLUMN "photo_key" TEXT;

CREATE TABLE "shopping_list_item_photos" (
    "item_id" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shopping_list_item_photos_pkey" PRIMARY KEY ("item_id")
);

ALTER TABLE "shopping_list_item_photos" ADD CONSTRAINT "shopping_list_item_photos_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "shopping_list_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
