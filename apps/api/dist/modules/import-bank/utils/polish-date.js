"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parsePolishDate = parsePolishDate;
exports.inferSlashDateOrder = inferSlashDateOrder;
function toIsoDay(year, month, day) {
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    if (m < 1 || m > 12 || d < 1)
        return '';
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    if (d > daysInMonth)
        return '';
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}
const DAY_MONTH_YEAR = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/;
function parsePolishDate(raw, format = 'auto') {
    if (!raw)
        return '';
    const s = raw.trim().split(/[\sT]/)[0];
    if (format === 'YYYY-MM-DD') {
        const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
        return m ? toIsoDay(m[1], m[2], m[3]) : '';
    }
    if (format === 'DD-MM-YYYY' || format === 'DD.MM.YYYY') {
        const sep = format === 'DD-MM-YYYY' ? /-/ : /\./;
        const m = s.match(new RegExp(`^(\\d{1,2})${sep.source}(\\d{1,2})${sep.source}(\\d{4})$`));
        return m ? toIsoDay(m[3], m[2], m[1]) : '';
    }
    if (format === 'MM/DD/YYYY') {
        const m = s.match(DAY_MONTH_YEAR);
        return m ? toIsoDay(m[3], m[1], m[2]) : '';
    }
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m)
        return toIsoDay(m[1], m[2], m[3]);
    m = s.match(DAY_MONTH_YEAR);
    if (m)
        return toIsoDay(m[3], m[2], m[1]);
    return '';
}
function inferSlashDateOrder(raws) {
    let firstOver12 = false;
    let secondOver12 = false;
    for (const raw of raws) {
        const m = (raw ?? '').trim().split(/[\sT]/)[0].match(DAY_MONTH_YEAR);
        if (!m)
            continue;
        if (Number(m[1]) > 12)
            firstOver12 = true;
        if (Number(m[2]) > 12)
            secondOver12 = true;
    }
    return secondOver12 && !firstOver12 ? 'MM/DD/YYYY' : 'auto';
}
//# sourceMappingURL=polish-date.js.map