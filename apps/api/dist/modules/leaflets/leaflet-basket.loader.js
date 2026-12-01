"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadUsualBasket = loadUsualBasket;
const leaflet_basket_util_1 = require("./leaflet-basket.util");
async function loadUsualBasket(prisma, priceHistory, accountId, now) {
    const [rows, listItems] = await Promise.all([
        priceHistory.getBasketRows(accountId),
        prisma.shoppingListItem.findMany({
            where: {
                accountId,
                isChecked: false,
                isDeleted: false,
                canonicalName: { not: null },
                shoppingList: { isDeleted: false, isArchived: false },
            },
            select: { canonicalName: true },
        }),
    ]);
    const listNames = listItems.map((i) => i.canonicalName).filter((n) => !!n);
    return { basket: (0, leaflet_basket_util_1.buildUsualBasket)(rows, listNames, now), rows };
}
//# sourceMappingURL=leaflet-basket.loader.js.map