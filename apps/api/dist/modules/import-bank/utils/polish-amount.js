"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parsePolishAmount = parsePolishAmount;
const EMPTY_MARKERS = new Set(['', '-', '–', '—']);
function parsePolishAmount(raw, format = 'polish') {
    if (raw == null)
        return NaN;
    const trimmed = String(raw).trim();
    if (EMPTY_MARKERS.has(trimmed))
        return NaN;
    let s = trimmed.replace(/\s*[A-Z]{3}\s*$/u, '');
    s = s.replace(/[\s ]/g, '');
    if (format === 'standard') {
        s = s.replace(/,/g, '');
    }
    else {
        if (s.includes(',') && s.includes('.')) {
            const lastCommaIdx = s.lastIndexOf(',');
            const lastPeriodIdx = s.lastIndexOf('.');
            if (lastPeriodIdx > lastCommaIdx) {
                s = s.replace(/,/g, '');
            }
            else {
                s = s.replace(/\./g, '');
                s = s.replace(/,/g, '.');
            }
        }
        else if (s.includes(',')) {
            s = s.replace(/,/g, '.');
        }
    }
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : NaN;
}
//# sourceMappingURL=polish-amount.js.map