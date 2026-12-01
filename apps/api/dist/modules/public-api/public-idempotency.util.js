"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findOwnByIdempotencyKey = findOwnByIdempotencyKey;
const public_api_error_1 = require("./public-api-error");
const keyConflict = (message) => new public_api_error_1.PublicApiError(409, 'idempotency_key_conflict', message);
const NOUN_PHRASE = { expense: 'an expense', income: 'an income', budget: 'a budget' };
async function findOwnByIdempotencyKey(model, ctx, key, opts) {
    const rows = (await model.findMany({
        where: { accountId: ctx.accountId, OR: [{ clientId: key }, { id: key }] },
        select: {
            id: true,
            clientId: true,
            createdByOAuthClientId: true,
            isDeleted: true,
            ...(opts.hasPlanned && { isPlanned: true }),
        },
        take: 2,
    }));
    if (rows.some((r) => r.id === key && r.clientId !== key)) {
        throw keyConflict('This Idempotency-Key is already used by another record. Use a new UUID.');
    }
    const own = rows.find((r) => r.clientId === key);
    if (!own)
        return null;
    if (own.createdByOAuthClientId !== ctx.clientDbId) {
        throw keyConflict('This Idempotency-Key is already used by another record. Use a new UUID.');
    }
    if (own.isDeleted || own.isPlanned) {
        throw keyConflict(`This Idempotency-Key belongs to ${NOUN_PHRASE[opts.noun]} that has since been deleted. Use a new UUID.`);
    }
    return own.id;
}
//# sourceMappingURL=public-idempotency.util.js.map