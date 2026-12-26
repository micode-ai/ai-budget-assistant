-- A fill-up may be logged without an odometer reading (ABA-1055).
ALTER TABLE "fuel_logs" ALTER COLUMN "odometer_km" DROP NOT NULL;
