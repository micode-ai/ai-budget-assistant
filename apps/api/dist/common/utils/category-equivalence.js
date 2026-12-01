"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeCategoryName = void 0;
exports.findEquivalentCategory = findEquivalentCategory;
const category_key_util_1 = require("./category-key.util");
Object.defineProperty(exports, "normalizeCategoryName", { enumerable: true, get: function () { return category_key_util_1.normalizeCategoryName; } });
const deposit_category_1 = require("./deposit-category");
function findEquivalentCategory(candidate, existing) {
    if (!(0, category_key_util_1.normalizeCategoryName)(candidate))
        return null;
    const hit = (0, category_key_util_1.matchKeyedCategory)(candidate, 'expense', existing) ?? (0, category_key_util_1.matchKeyedCategory)(candidate, 'income', existing);
    if (hit)
        return hit;
    if ((0, deposit_category_1.isDepositCategoryName)(candidate)) {
        for (const c of existing)
            if ((0, deposit_category_1.isDepositCategoryName)(c.name))
                return c;
    }
    return null;
}
//# sourceMappingURL=category-equivalence.js.map