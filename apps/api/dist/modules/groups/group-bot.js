"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BOT_REQUEST_ID_PREFIX = exports.BOT_GROUP_DESCRIPTION_MAX = exports.BOT_GROUP_DRAFT_TTL_SEC = exports.BOT_GROUP_PICKER_MAX = void 0;
exports.parseGroupCommand = parseGroupCommand;
exports.truncateCodePoints = truncateCodePoints;
exports.botClientRequestId = botClientRequestId;
exports.formatBotMoney = formatBotMoney;
const crypto_1 = require("crypto");
const exchange_rate_service_1 = require("../currency-exchange/exchange-rate.service");
const group_fx_1 = require("./group-fx");
exports.BOT_GROUP_PICKER_MAX = 10;
exports.BOT_GROUP_DRAFT_TTL_SEC = 1800;
exports.BOT_GROUP_DESCRIPTION_MAX = 120;
const SYMBOLS = {
    '₴': 'UAH',
    R$: 'BRL',
    $: 'USD',
    '€': 'EUR',
    zł: 'PLN',
    '£': 'GBP',
    '₽': 'RUB',
    Br: 'BYN',
};
const SYMBOL_RE = '(?:₴|R\\$|\\$|€|zł|£|₽|Br)';
const COMMAND_RE = new RegExp(`^(${SYMBOL_RE})?\\s*(\\d+(?:[.,]\\d+)?)\\s*(${SYMBOL_RE}(?![A-Za-z]))?\\s*(.*)$`, 's');
function parseGroupCommand(args) {
    const m = COMMAND_RE.exec(args.trim());
    if (!m)
        return null;
    const [, before, rawAmount, after] = m;
    let rest = (m[4] ?? '').trim();
    if (!/^\d+([.,]\d{1,2})?$/.test(rawAmount))
        return null;
    const amount = Number(rawAmount.replace(',', '.'));
    if (!Number.isFinite(amount) || amount < group_fx_1.GROUP_AMOUNT_MIN || amount > group_fx_1.GROUP_AMOUNT_MAX)
        return null;
    let currencyCode = before ? SYMBOLS[before] : after ? SYMBOLS[after] : null;
    if (!currencyCode) {
        const code = /^([A-Za-z]{3})(?=\s|$)/.exec(rest);
        if (code) {
            const upper = code[1].toUpperCase();
            const supported = exchange_rate_service_1.SUPPORTED_RATE_CURRENCIES.includes(upper);
            if (supported || code[1] === upper) {
                currencyCode = upper;
                rest = rest.slice(3).trim();
            }
        }
    }
    return { amount, currencyCode, description: truncateCodePoints(rest, exports.BOT_GROUP_DESCRIPTION_MAX).trim() };
}
function truncateCodePoints(s, max) {
    const cps = Array.from(s);
    return cps.length <= max ? s : cps.slice(0, max).join('');
}
exports.BOT_REQUEST_ID_PREFIX = 'bot:';
function botClientRequestId(namespace, messageKey, userId, groupId) {
    const digest = (0, crypto_1.createHash)('sha256').update(JSON.stringify([namespace, messageKey, userId, groupId])).digest('hex');
    return `${exports.BOT_REQUEST_ID_PREFIX}${digest.slice(0, 40)}`;
}
function formatBotMoney(amount, currency) {
    return `${amount.toFixed(2)} ${currency}`;
}
//# sourceMappingURL=group-bot.js.map