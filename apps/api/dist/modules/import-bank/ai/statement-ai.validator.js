"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateMappingResponse = validateMappingResponse;
exports.validateExtractedRows = validateExtractedRows;
const AMOUNT_FORMATS = ['polish', 'standard'];
const DATE_FORMATS = ['auto', 'DD.MM.YYYY', 'DD-MM-YYYY', 'YYYY-MM-DD'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_CURRENCY = /^[A-Z]{3}$/;
const SUPPORTED_AI_CURRENCIES = new Set(['USD', 'EUR', 'PLN', 'GBP', 'UAH', 'RUB', 'BYN', 'CZK', 'SEK', 'NOK', 'DKK', 'HUF', 'RON', 'CHF', 'BRL']);
function parseJson(raw) {
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
    try {
        return JSON.parse(cleaned);
    }
    catch {
        return null;
    }
}
function validateMappingResponse(raw, headers) {
    const parsed = parseJson(raw);
    if (!parsed || typeof parsed !== 'object')
        return null;
    const known = new Set(headers);
    const isKnown = (v) => typeof v === 'string' && known.has(v);
    if (!isKnown(parsed.date) || !isKnown(parsed.description))
        return null;
    let amount;
    if (isKnown(parsed.amount)) {
        amount = parsed.amount;
    }
    else if (parsed.amount &&
        typeof parsed.amount === 'object' &&
        isKnown(parsed.amount.debit) &&
        isKnown(parsed.amount.credit)) {
        amount = { debit: parsed.amount.debit, credit: parsed.amount.credit };
    }
    else {
        return null;
    }
    if (parsed.currency !== undefined && parsed.currency !== null && !isKnown(parsed.currency))
        return null;
    if (parsed.counterparty !== undefined && parsed.counterparty !== null && !isKnown(parsed.counterparty))
        return null;
    if (!AMOUNT_FORMATS.includes(parsed.amountFormat))
        return null;
    if (!DATE_FORMATS.includes(parsed.dateFormat))
        return null;
    const mapping = {
        date: parsed.date,
        amount,
        description: parsed.description,
        ...(isKnown(parsed.currency) ? { currency: parsed.currency } : {}),
        ...(isKnown(parsed.counterparty) ? { counterparty: parsed.counterparty } : {}),
    };
    return {
        mapping,
        amountFormat: parsed.amountFormat,
        dateFormat: parsed.dateFormat,
        ...(typeof parsed.bankLabel === 'string' && parsed.bankLabel.trim()
            ? { bankLabel: parsed.bankLabel.trim().slice(0, 64) }
            : {}),
    };
}
function validateExtractedRows(raw) {
    const parsed = parseJson(raw);
    const rows = parsed?.rows;
    if (!Array.isArray(rows))
        return [];
    const out = [];
    for (const r of rows) {
        if (!r || typeof r !== 'object')
            continue;
        if (typeof r.date !== 'string' || !ISO_DATE.test(r.date))
            continue;
        if (Number.isNaN(Date.parse(r.date)))
            continue;
        if (typeof r.amount !== 'number' || !Number.isFinite(r.amount))
            continue;
        if (typeof r.currencyCode !== 'string' || !ISO_CURRENCY.test(r.currencyCode))
            continue;
        if (!SUPPORTED_AI_CURRENCIES.has(r.currencyCode))
            continue;
        const description = typeof r.description === 'string' ? r.description.trim() : '';
        const merchant = typeof r.merchant === 'string' && r.merchant.trim() ? r.merchant.trim() : undefined;
        if (!description && !merchant)
            continue;
        out.push({
            date: r.date,
            amount: r.amount,
            currencyCode: r.currencyCode,
            description,
            ...(merchant ? { merchant } : {}),
        });
    }
    return out;
}
//# sourceMappingURL=statement-ai.validator.js.map