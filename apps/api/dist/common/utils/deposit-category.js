"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isDepositCategoryName = exports.depositCategoryName = exports.DEPOSIT_CATEGORY_NAMES = void 0;
exports.DEPOSIT_CATEGORY_NAMES = {
    en: 'Deposit',
    pl: 'Kaucja',
    de: 'Pfand',
    es: 'Depósito',
    fr: 'Consigne',
    nl: 'Statiegeld',
    ru: 'Залог за тару',
    ua: 'Застава за тару',
    be: 'Закладзь за тару',
    pt: 'Depósito de embalagens',
    br: 'Vasilhame',
};
const depositCategoryName = (language) => exports.DEPOSIT_CATEGORY_NAMES[language ?? ''] ?? exports.DEPOSIT_CATEGORY_NAMES.en;
exports.depositCategoryName = depositCategoryName;
const RESERVED = new Set(Object.values(exports.DEPOSIT_CATEGORY_NAMES).map((n) => n.trim().toLowerCase()));
const isDepositCategoryName = (name) => !!name && RESERVED.has(name.trim().toLowerCase());
exports.isDepositCategoryName = isDepositCategoryName;
//# sourceMappingURL=deposit-category.js.map