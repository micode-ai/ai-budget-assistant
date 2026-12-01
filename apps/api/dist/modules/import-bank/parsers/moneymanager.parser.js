"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MoneyManagerParser = void 0;
exports.resolveDateOrder = resolveDateOrder;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const delimiter_1 = require("../utils/delimiter");
const SIMPLE_HEADERS = ['id', 'date', 'type', 'title', 'amount', 'note'];
const SYMBOL_TO_CURRENCY = [
    [/zł|zl\b/i, 'PLN'],
    [/€/, 'EUR'],
    [/£/, 'GBP'],
    [/₴/, 'UAH'],
    [/₽/, 'RUB'],
    [/\bBr\b/, 'BYN'],
    [/R\$/, 'BRL'],
    [/\$/, 'USD'],
];
const INCOME_WORDS = new Set(['income', 'incomes']);
const EXPENSE_WORDS = new Set(['expense', 'expenses', 'exp.', 'exp']);
const SLASH_DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
const ISO_DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
class MoneyManagerParser {
    constructor() {
        this.id = 'moneymanager';
        this.displayName = 'Money Manager / 1Money';
    }
    detect(headers, _sampleRows = []) {
        return this.variantOf(headers) !== null;
    }
    parse(text, opts) {
        const delimiter = opts?.delimiter ?? (0, delimiter_1.sniffDelimiter)(text);
        const result = Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
            delimiter,
            transformHeader: (h) => stripBom(h).trim(),
        });
        const detectedHeaders = result.meta.fields ?? [];
        const data = result.data.map((r) => {
            const lowered = {};
            for (const [k, v] of Object.entries(r))
                lowered[k.toLowerCase()] = v;
            return lowered;
        });
        const variant = this.variantOf(detectedHeaders) ?? 'full';
        const order = resolveDateOrder(data.map((r) => firstDateToken(r['date'] ?? '')));
        const fallbackCurrency = opts?.defaultCurrency ?? 'PLN';
        const rows = data
            .map((r, i) => variant === 'simple'
            ? this.toSimpleRow(r, i, order, fallbackCurrency)
            : this.toFullRow(r, i, order, fallbackCurrency))
            .filter((r) => r != null);
        return { rows, detectedHeaders };
    }
    variantOf(headers) {
        const lower = headers.map((h) => stripBom(h).toLowerCase().trim());
        const set = new Set(lower);
        if (set.has('income/expense') && set.has('subcategory') && set.has('account'))
            return 'full';
        if (lower.length === SIMPLE_HEADERS.length && SIMPLE_HEADERS.every((h) => set.has(h)))
            return 'simple';
        return null;
    }
    toFullRow(r, idx, order, fallbackCurrency) {
        const get = (key) => (r[key] ?? '').trim();
        const kind = directionOf(get('income/expense'));
        if (!kind)
            return null;
        const date = toIsoDate(get('date'), order);
        if (!date)
            return null;
        const amount = (0, polish_amount_1.parsePolishAmount)(get('amount'), 'polish');
        if (!Number.isFinite(amount) || amount === 0)
            return null;
        const note = get('note');
        const desc = get('description');
        const category = get('category');
        const subcategory = get('subcategory');
        const description = note || desc || category;
        if (!description)
            return null;
        return {
            idx,
            kind,
            date,
            amount: Math.abs(amount),
            currencyCode: (get('currency') || fallbackCurrency).toUpperCase(),
            description,
            merchant: note || desc || undefined,
            suggestedCategoryName: category ? (subcategory ? `${category} / ${subcategory}` : category) : undefined,
        };
    }
    toSimpleRow(r, idx, order, fallbackCurrency) {
        const get = (key) => (r[key] ?? '').trim();
        const kind = directionOf(get('type'));
        if (!kind)
            return null;
        const date = toIsoDate(get('date'), order);
        if (!date)
            return null;
        const rawAmount = get('amount');
        const amount = (0, polish_amount_1.parsePolishAmount)(rawAmount.replace(/[^\d.,-]/g, ''), 'polish');
        if (!Number.isFinite(amount) || amount === 0)
            return null;
        const category = get('title');
        const note = get('note');
        const description = note || category;
        if (!description)
            return null;
        return {
            idx,
            kind,
            date,
            amount: Math.abs(amount),
            currencyCode: currencyFromSymbol(rawAmount) ?? fallbackCurrency,
            description,
            merchant: note || undefined,
            suggestedCategoryName: category || undefined,
        };
    }
}
exports.MoneyManagerParser = MoneyManagerParser;
function directionOf(raw) {
    const v = raw.toLowerCase().trim();
    if (INCOME_WORDS.has(v))
        return 'income';
    if (EXPENSE_WORDS.has(v))
        return 'expense';
    return null;
}
function currencyFromSymbol(raw) {
    const code = raw.match(/\b(PLN|EUR|USD|GBP|UAH|RUB|BYN|CZK|SEK|NOK|DKK|HUF|RON|CHF|BRL)\b/i);
    if (code)
        return code[1].toUpperCase();
    return SYMBOL_TO_CURRENCY.find(([re]) => re.test(raw))?.[1];
}
function firstDateToken(raw) {
    return raw.trim().split(/[\sT]/)[0];
}
function resolveDateOrder(tokens) {
    for (const t of tokens) {
        const m = t.match(SLASH_DATE);
        if (!m)
            continue;
        if (Number(m[1]) > 12)
            return 'dmy';
        if (Number(m[2]) > 12)
            return 'mdy';
    }
    return 'dmy';
}
function toIsoDate(raw, order) {
    const token = firstDateToken(raw);
    let y;
    let mo;
    let d;
    const iso = token.match(ISO_DATE);
    const slash = token.match(SLASH_DATE);
    if (iso) {
        [y, mo, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    }
    else if (slash) {
        const a = Number(slash[1]);
        const b = Number(slash[2]);
        y = Number(slash[3]);
        [d, mo] = order === 'dmy' ? [a, b] : [b, a];
    }
    else {
        return '';
    }
    if (mo < 1 || mo > 12 || d < 1 || d > 31)
        return '';
    return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const BOM = String.fromCharCode(0xfeff);
function stripBom(h) {
    return h.startsWith(BOM) ? h.slice(1) : h;
}
//# sourceMappingURL=moneymanager.parser.js.map