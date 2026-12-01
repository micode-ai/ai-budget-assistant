"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QUOTA_PUSH_THROTTLE_SEC = exports.PUSH_THROTTLE_SEC = exports.TOKEN_DAILY_MAX = exports.TOKEN_HOURLY_MAX = exports.PENALTY_WINDOW_MS = exports.BAD_RCPT_WINDOW_MS = exports.BAD_RCPT_MAX = exports.MAX_TEXT_CHARS = exports.MAX_IMAGE_BYTES = exports.MAX_PDF_BYTES = exports.STUCK_AFTER_MS = exports.INBOUND_SECRET_MIN_LENGTH = exports.VERIFICATION_RETENTION_MS = exports.TIER1_RECEIPT_RETENTION_MS = exports.RECEIPT_RETENTION_MS = exports.DEFAULT_INBOUND_DOMAIN = exports.INBOUND_TOKEN_PATTERN = void 0;
exports.isInboundMailEnabled = isInboundMailEnabled;
exports.getInboundMailDomain = getInboundMailDomain;
exports.INBOUND_TOKEN_PATTERN = /^[a-z2-7]{16}$/;
exports.DEFAULT_INBOUND_DOMAIN = 'in.ai-budget.pl';
const DAY_MS = 24 * 60 * 60 * 1000;
exports.RECEIPT_RETENTION_MS = 30 * DAY_MS;
exports.TIER1_RECEIPT_RETENTION_MS = 7 * DAY_MS;
exports.VERIFICATION_RETENTION_MS = 30 * 60 * 1000;
exports.INBOUND_SECRET_MIN_LENGTH = 32;
exports.STUCK_AFTER_MS = 10 * 60 * 1000;
exports.MAX_PDF_BYTES = 10 * 1024 * 1024;
exports.MAX_IMAGE_BYTES = 8 * 1024 * 1024;
exports.MAX_TEXT_CHARS = 100_000;
exports.BAD_RCPT_MAX = 10;
exports.BAD_RCPT_WINDOW_MS = 10 * 60 * 1000;
exports.PENALTY_WINDOW_MS = 60 * 60 * 1000;
exports.TOKEN_HOURLY_MAX = 20;
exports.TOKEN_DAILY_MAX = 60;
exports.PUSH_THROTTLE_SEC = 10 * 60;
exports.QUOTA_PUSH_THROTTLE_SEC = 24 * 60 * 60;
function isInboundMailEnabled(config) {
    return `${config.get('INBOUND_MAIL_ENABLED') ?? ''}`.trim().toLowerCase() === 'true';
}
function getInboundMailDomain(config) {
    const raw = `${config.get('INBOUND_MAIL_DOMAIN') ?? ''}`.trim().toLowerCase();
    return raw || exports.DEFAULT_INBOUND_DOMAIN;
}
//# sourceMappingURL=inbound-mail.config.js.map