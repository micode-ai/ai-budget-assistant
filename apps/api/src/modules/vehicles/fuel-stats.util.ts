import { withReading } from './service-interval.util';

export interface FuelEntry {
  date: Date;
  /** Null = the reading is not known (ABA-1055). */
  odometerKm: number | null;
  liters: number;
  amount: number;
  isFullTank: boolean;
}

export interface FuelSeriesPoint {
  date: string;
  lPer100Km: number;
  costPer100Km: number;
  /** The segment's distance and litres, so a period's consumption can be weighted. */
  km?: number;
  liters?: number;
}

export interface VehicleStats {
  consumptionLPer100Km: number | null;
  costPerKm: number | null;
  costPer100Km: number | null;
  totalKm: number;
  lastPricePerLiter: number | null;
  fillUps: number;
  series: FuelSeriesPoint[];
}

const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;

/**
 * Fill-ups with a reading in odometer order, each one without a reading placed by
 * date: right before the first reading taken after it.
 */
function inOrder(entries: FuelEntry[]): FuelEntry[] {
  const byDate = (a: FuelEntry, b: FuelEntry) => a.date.getTime() - b.date.getTime();
  const read = withReading(entries).sort((a, b) => a.odometerKm - b.odometerKm || byDate(a, b));
  const unread = entries.filter((e) => e.odometerKm == null).sort(byDate);
  const out: FuelEntry[] = [];
  let next = 0;
  for (const e of read) {
    while (next < unread.length && unread[next].date.getTime() < e.date.getTime()) out.push(unread[next++]);
    out.push(e);
  }
  return [...out, ...unread.slice(next)];
}

/** Full-tank method; see docs/contracts/vehicle-fuel-log.md. */
export function computeFuelStats(entries: FuelEntry[]): VehicleStats {
  const sorted = inOrder(entries);
  const last = sorted[sorted.length - 1];
  const lastPricePerLiter =
    last && last.liters > 0 ? round(last.amount / last.liters, 3) : null;

  const series: FuelSeriesPoint[] = [];
  let baseline: number | null = null;
  let accLiters = 0;
  let accCost = 0;
  let totalLiters = 0;
  let totalCost = 0;
  let totalKm = 0;

  for (const e of sorted) {
    if (baseline === null) {
      if (e.isFullTank && e.odometerKm != null) baseline = e.odometerKm;
      continue;
    }
    accLiters += e.liters;
    accCost += e.amount;
    // Without a reading a full tank cannot close an interval: its litres go into the next one that can.
    if (!e.isFullTank || e.odometerKm == null) continue;
    const km = e.odometerKm - baseline;
    if (km > 0) {
      series.push({
        date: e.date.toISOString().slice(0, 10),
        lPer100Km: round((accLiters / km) * 100, 2),
        costPer100Km: round((accCost / km) * 100, 2),
        km,
        liters: round(accLiters, 3),
      });
      totalLiters += accLiters;
      totalCost += accCost;
      totalKm += km;
    }
    baseline = e.odometerKm;
    accLiters = 0;
    accCost = 0;
  }

  return {
    consumptionLPer100Km: totalKm > 0 ? round((totalLiters / totalKm) * 100, 2) : null,
    costPerKm: totalKm > 0 ? round(totalCost / totalKm, 4) : null,
    costPer100Km: totalKm > 0 ? round((totalCost / totalKm) * 100, 2) : null,
    totalKm,
    lastPricePerLiter,
    fillUps: sorted.length,
    series,
  };
}
