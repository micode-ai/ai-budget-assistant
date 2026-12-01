"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.withFinancialMonthDefault = withFinancialMonthDefault;
function withFinancialMonthDefault(actionType, args, monthStart) {
    if (!monthStart || actionType !== 'get_expenses')
        return args;
    if (args.startDate || args.descriptionKeyword || args.categoryName)
        return args;
    return { ...args, startDate: monthStart };
}
//# sourceMappingURL=financial-month-args.js.map