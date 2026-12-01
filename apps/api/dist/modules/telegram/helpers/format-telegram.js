"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.escapeHtml = escapeHtml;
exports.markdownToTelegramHtml = markdownToTelegramHtml;
exports.formatCurrency = formatCurrency;
function escapeHtml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}
function markdownToTelegramHtml(md) {
    let html = escapeHtml(md);
    html = html.replace(/```[\s\S]*?```/g, (match) => {
        const code = match.replace(/```\w*\n?/g, '').replace(/```/g, '');
        return `<pre>${code}</pre>`;
    });
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    html = html.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<i>$1</i>');
    html = html.replace(/^#{1,6}\s+(.+)$/gm, '<b>$1</b>');
    return html;
}
function formatCurrency(amount, currencyCode) {
    return `${amount.toFixed(2)} ${currencyCode}`;
}
//# sourceMappingURL=format-telegram.js.map