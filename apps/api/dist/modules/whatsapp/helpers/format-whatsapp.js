"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.markdownToWhatsApp = markdownToWhatsApp;
const BOLD_OPEN = 'BO';
const BOLD_CLOSE = 'BC';
function markdownToWhatsApp(markdown) {
    let out = markdown;
    out = out.replace(/\*\*(.+?)\*\*/g, `${BOLD_OPEN}$1${BOLD_CLOSE}`);
    out = out.replace(/\*([^*\n]+?)\*/g, '_$1_');
    out = out.split(BOLD_OPEN).join('*').split(BOLD_CLOSE).join('*');
    return out;
}
//# sourceMappingURL=format-whatsapp.js.map