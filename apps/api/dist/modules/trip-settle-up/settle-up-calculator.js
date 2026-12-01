"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.round2 = round2;
exports.computeBalances = computeBalances;
exports.simplifyDebts = simplifyDebts;
function round2(n) {
    return Math.round(n * 100) / 100;
}
function computeBalances(expenses) {
    const net = new Map();
    for (const exp of expenses) {
        net.set(exp.paidByUserId, round2((net.get(exp.paidByUserId) ?? 0) + exp.amountInAccountCurrency));
        for (const share of exp.shares) {
            net.set(share.userId, round2((net.get(share.userId) ?? 0) - share.shareAmount));
        }
    }
    return Array.from(net.entries()).map(([userId, netAmount]) => ({ userId, netAmount }));
}
function simplifyDebts(balances) {
    const creditors = balances
        .filter((b) => b.netAmount > 0.005)
        .map((b) => ({ ...b }))
        .sort((a, b) => b.netAmount - a.netAmount);
    const debtors = balances
        .filter((b) => b.netAmount < -0.005)
        .map((b) => ({ userId: b.userId, netAmount: -b.netAmount }))
        .sort((a, b) => b.netAmount - a.netAmount);
    const transfers = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
        const debtor = debtors[i];
        const creditor = creditors[j];
        const amount = round2(Math.min(debtor.netAmount, creditor.netAmount));
        if (amount > 0.005) {
            transfers.push({ fromUserId: debtor.userId, toUserId: creditor.userId, amount });
        }
        debtor.netAmount = round2(debtor.netAmount - amount);
        creditor.netAmount = round2(creditor.netAmount - amount);
        if (debtor.netAmount <= 0.005)
            i++;
        if (creditor.netAmount <= 0.005)
            j++;
    }
    return transfers;
}
//# sourceMappingURL=settle-up-calculator.js.map