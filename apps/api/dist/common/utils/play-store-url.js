"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PLAY_STORE_URL = void 0;
exports.playStoreUrl = playStoreUrl;
exports.PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.budget.assistant';
function playStoreUrl(tags) {
    const ref = new URLSearchParams({ src: tags.src, loc: tags.loc });
    if (tags.lang)
        ref.set('lang', tags.lang);
    ref.set('utm_source', tags.src);
    ref.set('utm_medium', tags.loc);
    return `${exports.PLAY_STORE_URL}&referrer=${encodeURIComponent(ref.toString())}`;
}
//# sourceMappingURL=play-store-url.js.map