"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.signUnsubscribeToken = signUnsubscribeToken;
exports.verifyUnsubscribeToken = verifyUnsubscribeToken;
exports.signSupportUnsubscribeToken = signSupportUnsubscribeToken;
exports.verifySupportUnsubscribeToken = verifySupportUnsubscribeToken;
exports.buildUnsubscribeUrl = buildUnsubscribeUrl;
exports.buildSupportUnsubscribeUrl = buildSupportUnsubscribeUrl;
const crypto_1 = require("crypto");
const PURPOSE = 'unsubscribe:onboarding:';
const SUPPORT_PURPOSE = 'unsubscribe:support:';
function signFor(purpose, userId, secret) {
    return (0, crypto_1.createHmac)('sha256', secret).update(purpose + userId).digest('base64url');
}
function verifyFor(purpose, userId, token, secret) {
    if (!userId || !token || !secret)
        return false;
    const expected = Buffer.from(signFor(purpose, userId, secret));
    const given = Buffer.from(token);
    return expected.length === given.length && (0, crypto_1.timingSafeEqual)(expected, given);
}
function signUnsubscribeToken(userId, secret) {
    return signFor(PURPOSE, userId, secret);
}
function verifyUnsubscribeToken(userId, token, secret) {
    return verifyFor(PURPOSE, userId, token, secret);
}
function signSupportUnsubscribeToken(userId, secret) {
    return signFor(SUPPORT_PURPOSE, userId, secret);
}
function verifySupportUnsubscribeToken(userId, token, secret) {
    return verifyFor(SUPPORT_PURPOSE, userId, token, secret);
}
function buildUnsubscribeUrl(baseUrl, userId, secret) {
    const qs = new URLSearchParams({ u: userId, t: signUnsubscribeToken(userId, secret) });
    return `${baseUrl.replace(/\/+$/, '')}/api/v1/mail/unsubscribe?${qs.toString()}`;
}
function buildSupportUnsubscribeUrl(baseUrl, userId, secret) {
    const qs = new URLSearchParams({ u: userId, t: signSupportUnsubscribeToken(userId, secret) });
    return `${baseUrl.replace(/\/+$/, '')}/api/v1/mail/unsubscribe/support?${qs.toString()}`;
}
//# sourceMappingURL=email-unsubscribe.js.map