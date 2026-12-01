"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NO_FX = exports.FX_RATE_MAX = exports.GROUP_AMOUNT_MAX = exports.GROUP_AMOUNT_MIN = void 0;
exports.isAllowedEntryCurrency = isAllowedEntryCurrency;
exports.entryCurrencyOptions = entryCurrencyOptions;
exports.isValidManualRate = isValidManualRate;
exports.convertAtRate = convertAtRate;
exports.resolveConvertedShares = resolveConvertedShares;
exports.planExpenseFxEdit = planExpenseFxEdit;
const fx_1 = require("../../common/utils/fx");
const settle_up_calculator_1 = require("../trip-settle-up/settle-up-calculator");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const group_ledger_1 = require("./group-ledger");
exports.GROUP_AMOUNT_MIN = 0.01;
exports.GROUP_AMOUNT_MAX = 1_000_000;
exports.FX_RATE_MAX = 1_000_000;
exports.NO_FX = {
    originalAmount: null,
    originalCurrency: null,
    fxRate: null,
    fxRateSource: null,
    fxRateAt: null,
};
function isAllowedEntryCurrency(code, groupCurrency) {
    if (typeof code !== 'string')
        return false;
    return code === groupCurrency || exchange_rate_service_1.SUPPORTED_RATE_CURRENCIES.includes(code);
}
function entryCurrencyOptions(groupCurrency) {
    return [groupCurrency, ...exchange_rate_service_1.SUPPORTED_RATE_CURRENCIES.filter((c) => c !== groupCurrency)];
}
function isValidManualRate(rate) {
    return (typeof rate === 'number' &&
        Number.isFinite(rate) &&
        rate > 0 &&
        rate <= exports.FX_RATE_MAX &&
        Math.round(rate * 1e8) / 1e8 === rate);
}
function convertAtRate(entryAmount, entryCurrency, groupCurrency, rate, source, at) {
    if (entryCurrency === groupCurrency)
        return { ok: true, amount: (0, settle_up_calculator_1.round2)(entryAmount), fx: exports.NO_FX };
    const amount = (0, fx_1.applyUnitRate)(entryAmount, rate);
    if (amount < exports.GROUP_AMOUNT_MIN || amount > exports.GROUP_AMOUNT_MAX)
        return { ok: false, reason: 'out_of_range' };
    return {
        ok: true,
        amount,
        fx: {
            originalAmount: (0, settle_up_calculator_1.round2)(entryAmount),
            originalCurrency: entryCurrency,
            fxRate: rate,
            fxRateSource: source,
            fxRateAt: at,
        },
    };
}
function resolveConvertedShares(convertedAmount, originalAmount, splitType, raw) {
    if (originalAmount === null || splitType !== 'exact')
        return (0, group_ledger_1.resolveGroupShares)(convertedAmount, splitType, raw);
    (0, group_ledger_1.resolveGroupShares)(originalAmount, 'exact', raw);
    return (0, group_ledger_1.resolveGroupShares)(convertedAmount, 'shares', raw).map((s, i) => ({ ...s, shareValue: raw[i].value ?? 0 }));
}
function planExpenseFxEdit(stored, groupCurrency, dto) {
    const storedForeign = stored.originalCurrency !== null && stored.originalCurrency !== groupCurrency;
    const currentCurrency = storedForeign ? stored.originalCurrency : groupCurrency;
    const nextCurrency = dto.currencyCode ?? currentCurrency;
    const currentEntry = storedForeign && stored.originalAmount !== null ? stored.originalAmount : stored.amount;
    const entryAmount = dto.amount ?? currentEntry;
    if (nextCurrency === groupCurrency) {
        if (!storedForeign && dto.amount === undefined)
            return { kind: 'keep' };
        return { kind: 'group', entryAmount };
    }
    if (nextCurrency !== currentCurrency) {
        return dto.fxRate !== undefined
            ? { kind: 'manual', entryAmount, currency: nextCurrency, rate: dto.fxRate }
            : { kind: 'provider', entryAmount, currency: nextCurrency };
    }
    if (dto.fxRate !== undefined && dto.fxRate !== stored.fxRate) {
        return { kind: 'manual', entryAmount, currency: nextCurrency, rate: dto.fxRate };
    }
    if (dto.amount !== undefined && dto.amount !== currentEntry)
        return { kind: 'reuse', entryAmount };
    return { kind: 'keep' };
}
//# sourceMappingURL=group-fx.js.map