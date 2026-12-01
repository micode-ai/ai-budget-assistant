"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toTelegramKeyboard = toTelegramKeyboard;
const chart_sender_registry_1 = require("../../charts/chart-sender.registry");
function toTelegramKeyboard(buttons) {
    return {
        inline_keyboard: buttons.map((row) => row.map((b) => ({
            text: b.label,
            callback_data: (0, chart_sender_registry_1.isGroupButtonId)(b.id) ? `sg:${b.id.slice(1)}` : `st:${b.id}`,
        }))),
    };
}
//# sourceMappingURL=telegram-keyboard.js.map