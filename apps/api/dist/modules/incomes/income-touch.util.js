"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.touchIncomes = touchIncomes;
async function touchIncomes(client, accountId, where) {
    if (Object.values(where).some((v) => v === undefined))
        return;
    await client.income.updateMany({ where: { ...where, accountId }, data: { updatedAt: new Date() } });
}
//# sourceMappingURL=income-touch.util.js.map