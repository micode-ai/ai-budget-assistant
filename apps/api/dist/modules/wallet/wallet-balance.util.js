"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMPTY_WALLET_TOTALS = void 0;
exports.buildWalletBalanceRow = buildWalletBalanceRow;
exports.accountCurrencyKey = accountCurrencyKey;
exports.EMPTY_WALLET_TOTALS = {
    totalIncomes: 0,
    totalExpenses: 0,
    totalExchangedIn: 0,
    totalExchangedOut: 0,
    totalTransferredIn: 0,
    totalTransferredOut: 0,
};
function buildWalletBalanceRow(currencyCode, initialAmount, totals) {
    const currentBalance = initialAmount +
        totals.totalIncomes -
        totals.totalExpenses +
        totals.totalExchangedIn -
        totals.totalExchangedOut +
        totals.totalTransferredIn -
        totals.totalTransferredOut +
        (totals.totalAdjustments ?? 0);
    return {
        currencyCode,
        initialAmount,
        ...totals,
        totalAdjustments: totals.totalAdjustments ?? 0,
        currentBalance,
    };
}
function accountCurrencyKey(accountId, currencyCode) {
    return `${accountId}|${currencyCode}`;
}
//# sourceMappingURL=wallet-balance.util.js.map