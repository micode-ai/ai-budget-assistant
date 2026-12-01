"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isPublicApiEnabled = isPublicApiEnabled;
function isPublicApiEnabled(config) {
    return `${config.get('PUBLIC_API_ENABLED') ?? ''}`.trim().toLowerCase() === 'true';
}
//# sourceMappingURL=oauth.config.js.map