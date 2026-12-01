"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WalletParser = void 0;
const Papa = require("papaparse");
const polish_amount_1 = require("../utils/polish-amount");
const polish_date_1 = require("../utils/polish-date");
const delimiter_1 = require("../utils/delimiter");
class WalletParser {
    constructor() {
        this.id = 'wallet';
        this.displayName = 'Wallet by BudgetBakers';
    }
    detect(headers, _sampleRows = []) {
        const lower = new Set(headers.map((h) => h.toLowerCase().trim()));
        const hasRef = lower.has('refamount') || lower.has('ref_currency_amount');
        return hasRef && lower.has('type') && lower.has('transfer');
    }
    parse(text, opts) {
        const delimiter = opts?.delimiter ?? (0, delimiter_1.sniffDelimiter)(text);
        const result = Papa.parse(text, {
            header: true,
            skipEmptyLines: true,
            delimiter,
            transformHeader: (h) => h.trim(),
        });
        const detectedHeaders = result.meta.fields ?? [];
        const lowered = result.data.map((r) => {
            const out = {};
            for (const [k, v] of Object.entries(r))
                out[k.toLowerCase()] = v;
            return out;
        });
        const dateFormat = (0, polish_date_1.inferSlashDateOrder)(lowered.map((r) => r['date'] ?? ''));
        const rows = lowered
            .map((r, i) => this.toRow(r, i, dateFormat))
            .filter((r) => r != null);
        return { rows, detectedHeaders };
    }
    toRow(r, idx, dateFormat) {
        const get = (key) => (r[key] ?? '').trim();
        if (get('transfer').toLowerCase() === 'true')
            return null;
        const date = (0, polish_date_1.parsePolishDate)(get('date'), dateFormat);
        if (!date)
            return null;
        const amount = (0, polish_amount_1.parsePolishAmount)(get('amount'), 'polish');
        if (!Number.isFinite(amount) || amount === 0)
            return null;
        const type = get('type').toLowerCase();
        const kind = type === 'income' || type === 'incomes'
            ? 'income'
            : type === 'expense' || type === 'expenses'
                ? 'expense'
                : amount < 0
                    ? 'expense'
                    : 'income';
        const note = get('note');
        const payee = get('payee');
        const category = get('category');
        const description = note || payee || category;
        if (!description)
            return null;
        return {
            idx,
            kind,
            date,
            amount: Math.abs(amount),
            currencyCode: (get('currency') || 'PLN').toUpperCase(),
            description,
            merchant: payee || undefined,
            suggestedCategoryName: category || undefined,
        };
    }
}
exports.WalletParser = WalletParser;
//# sourceMappingURL=wallet.parser.js.map