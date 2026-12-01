"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.markdownToSlack = markdownToSlack;
function markdownToSlack(text) {
    return text
        .replace(/\*\*(.+?)\*\*/g, '*$1*')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<$2|$1>');
}
//# sourceMappingURL=format-slack.js.map