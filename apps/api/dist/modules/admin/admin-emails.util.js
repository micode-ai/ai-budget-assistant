"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseAdminEmails = parseAdminEmails;
function parseAdminEmails(raw = process.env.ADMIN_EMAILS) {
    return (raw || '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
}
//# sourceMappingURL=admin-emails.util.js.map