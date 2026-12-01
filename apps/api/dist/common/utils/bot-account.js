"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mentionsAccountName = mentionsAccountName;
exports.resolveAccountFromMessage = resolveAccountFromMessage;
exports.accountFooter = accountFooter;
function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function mentionsAccountName(message, name) {
    const n = name.trim();
    if (n.length < 2)
        return false;
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(n)}($|[^\\p{L}\\p{N}])`, 'iu');
    return re.test(message);
}
function resolveAccountFromMessage(message, accounts, currentAccountId) {
    if (accounts.length <= 1) {
        return { resolvedAccountId: currentAccountId, resolvedAccountName: null, wasOverridden: false };
    }
    const matches = accounts.filter((a) => mentionsAccountName(message, a.name));
    if (matches.length === 0) {
        return { resolvedAccountId: currentAccountId, resolvedAccountName: null, wasOverridden: false };
    }
    const best = [...matches].sort((a, b) => b.name.length - a.name.length)[0];
    return {
        resolvedAccountId: best.id,
        resolvedAccountName: best.name,
        wasOverridden: best.id !== currentAccountId,
    };
}
function accountFooter(t, lang, account, escape = (s) => s) {
    if (!account.multiAccount || !account.name)
        return '';
    const key = account.fromMessage ? 'accountFooterFromMessage' : 'accountFooter';
    return '\n\n' + t(key, lang, { name: escape(account.name) });
}
//# sourceMappingURL=bot-account.js.map