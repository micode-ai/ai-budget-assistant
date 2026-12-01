"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeSafeToSpend = computeSafeToSpend;
function computeSafeToSpend(inputs) {
    const { walletBalance, expectedIncome, upcomingSubscriptions, upcomingRecurring, goalContributions, buffer, daysRemaining, } = inputs;
    const projectedObligations = Math.max(0, upcomingSubscriptions) +
        Math.max(0, upcomingRecurring) +
        Math.max(0, goalContributions);
    const projectedAvailable = walletBalance + Math.max(0, expectedIncome) - projectedObligations;
    const safeDays = Math.max(1, daysRemaining);
    const safeToSpendToday = Math.max(0, (projectedAvailable - buffer) / safeDays);
    return {
        projectedObligations: Math.round(projectedObligations * 100) / 100,
        projectedAvailable: Math.round(projectedAvailable * 100) / 100,
        safeToSpendToday: Math.round(safeToSpendToday * 100) / 100,
    };
}
//# sourceMappingURL=safe-to-spend.util.js.map