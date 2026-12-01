"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.touchExpenses = touchExpenses;
async function touchExpenses(client, accountId, where) {
    if (Object.values(where).some((v) => v === undefined))
        return;
    await client.expense.updateMany({ where: { ...where, accountId }, data: { updatedAt: new Date() } });
}
//# sourceMappingURL=expense-touch.util.js.map