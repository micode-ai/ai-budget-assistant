"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeFuelStats = computeFuelStats;
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
function computeFuelStats(entries) {
    const sorted = [...entries].sort((a, b) => a.odometerKm - b.odometerKm || a.date.getTime() - b.date.getTime());
    const last = sorted[sorted.length - 1];
    const lastPricePerLiter = last && last.liters > 0 ? round(last.amount / last.liters, 3) : null;
    const series = [];
    let baseline = null;
    let accLiters = 0;
    let accCost = 0;
    let totalLiters = 0;
    let totalCost = 0;
    let totalKm = 0;
    for (const e of sorted) {
        if (baseline === null) {
            if (e.isFullTank)
                baseline = e.odometerKm;
            continue;
        }
        accLiters += e.liters;
        accCost += e.amount;
        if (!e.isFullTank)
            continue;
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
//# sourceMappingURL=fuel-stats.util.js.map