"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseIdempotencyKey = parseIdempotencyKey;
exports.assertReferencesBelongToAccount = assertReferencesBelongToAccount;
exports.fetchAccountCurrency = fetchAccountCurrency;
exports.writeContext = writeContext;
const public_api_error_1 = require("./public-api-error");
const public_categories_query_1 = require("./public-categories.query");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function parseIdempotencyKey(raw) {
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value !== 'string' || !UUID.test(value.trim())) {
        throw new public_api_error_1.PublicApiError(400, 'validation_failed', 'The Idempotency-Key header must be a UUID.', {
            fields: { 'Idempotency-Key': ['Idempotency-Key must be a UUID'] },
        });
    }
    return value.trim().toLowerCase();
}
async function assertReferencesBelongToAccount(prisma, accountId, refs, opts = {}) {
    const categoryType = opts.categoryType ?? 'expense';
    const tagIds = refs.tag_ids ?? [];
    const [categoryOk, tags, project] = await Promise.all([
        refs.category_id ? (0, public_categories_query_1.isPublicCategory)(prisma, accountId, refs.category_id, categoryType) : true,
        tagIds.length > 0
            ? prisma.tag.findMany({
                where: { id: { in: tagIds }, accountId, isDeleted: false },
                select: { id: true },
            })
            : [],
        refs.project_id
            ? prisma.project.findFirst({
                where: { id: refs.project_id, accountId, isDeleted: false },
                select: { id: true },
            })
            : null,
    ]);
    const fields = {};
    if (!categoryOk) {
        fields.category_id = [`category_id must be one of this account's ${categoryType} categories`];
    }
    const found = new Set(tags.map((t) => t.id));
    const missingTags = tagIds.filter((id) => !found.has(id));
    if (missingTags.length > 0) {
        fields.tag_ids = missingTags.map((id) => `tag_ids contains ${id}, which is not a tag of this account`);
    }
    if (refs.project_id && !project) {
        fields.project_id = ["project_id must be one of this account's projects"];
    }
    if (Object.keys(fields).length > 0) {
        throw new public_api_error_1.PublicApiError(422, 'validation_failed', 'The request references records that are not in this account.', {
            fields,
        });
    }
}
async function fetchAccountCurrency(prisma, accountId) {
    const account = await prisma.account.findUnique({
        where: { id: accountId },
        select: { currencyCode: true },
    });
    if (!account)
        throw new public_api_error_1.PublicApiError(404, 'not_found', 'Account not found.');
    return account.currencyCode;
}
function writeContext(req) {
    return { accountId: req.accountId, userId: req.user.id, clientDbId: req.oauth.clientDbId };
}
//# sourceMappingURL=public-write.shared.js.map