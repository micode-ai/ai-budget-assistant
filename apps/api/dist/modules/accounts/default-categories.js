"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDefaultCategories = getDefaultCategories;
const category_catalog_1 = require("../../common/utils/category-catalog");
function getDefaultCategories(language) {
    return category_catalog_1.CATEGORY_CATALOG.filter((e) => e.seeded).map((e) => {
        const c = {
            name: (0, category_catalog_1.catalogName)(e.key, e.type, language),
            icon: e.icon,
            color: e.color,
        };
        if (e.type === 'income')
            c.type = 'income';
        return c;
    });
}
//# sourceMappingURL=default-categories.js.map