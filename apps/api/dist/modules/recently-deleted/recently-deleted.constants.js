"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RECENTLY_DELETED_RETENTION_MS = exports.RECENTLY_DELETED_RETENTION_DAYS = void 0;
exports.retentionCutoff = retentionCutoff;
exports.RECENTLY_DELETED_RETENTION_DAYS = 30;
exports.RECENTLY_DELETED_RETENTION_MS = exports.RECENTLY_DELETED_RETENTION_DAYS * 24 * 60 * 60 * 1000;
function retentionCutoff(now = new Date()) {
    return new Date(now.getTime() - exports.RECENTLY_DELETED_RETENTION_MS);
}
//# sourceMappingURL=recently-deleted.constants.js.map