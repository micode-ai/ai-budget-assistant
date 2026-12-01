"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.columnMappingsEqual = columnMappingsEqual;
function amountMappingsEqual(a, b) {
    if (typeof a === 'string' || typeof b === 'string')
        return a === b;
    return a.debit === b.debit && a.credit === b.credit;
}
function columnMappingsEqual(a, b) {
    return (a.date === b.date &&
        amountMappingsEqual(a.amount, b.amount) &&
        a.description === b.description &&
        (a.currency ?? undefined) === (b.currency ?? undefined) &&
        (a.counterparty ?? undefined) === (b.counterparty ?? undefined));
}
//# sourceMappingURL=column-mapping.js.map