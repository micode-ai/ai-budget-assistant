"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseCommand = parseCommand;
const COMMANDS = [
    'expense',
    'income',
    'help',
    'unlink',
    'account',
    'menu',
    'newchat',
    'usage',
    'category',
    'categories',
    'categorize',
    'link',
    'digest',
    'stats',
];
const NUMBER_RE = /^\d+([.,]\d+)?/;
const DIGEST_RE = /^digest\s+(on|off|now)$/i;
const GROUP_RE = /^group(?:\s+((?:₴|\$|€|zł|£|₽|Br)?\s*\d[\s\S]*))?$/i;
function parseCommand(text) {
    const trimmed = text.trim();
    if (!trimmed)
        return null;
    const stripped = trimmed.startsWith('/') ? trimmed.slice(1) : trimmed;
    const firstWord = stripped.split(/\s+/)[0];
    const lowerFirst = firstWord.toLowerCase();
    if (lowerFirst === 'group') {
        const match = GROUP_RE.exec(stripped);
        return match ? { command: 'group', args: (match[1] ?? '').trim() } : null;
    }
    if (lowerFirst === 'digest') {
        const match = DIGEST_RE.exec(stripped);
        return match ? { command: 'digest', args: match[1].toLowerCase() } : null;
    }
    if (lowerFirst === 'stats') {
        return stripped.trim().toLowerCase() === 'stats' ? { command: 'stats', args: '' } : null;
    }
    if (COMMANDS.includes(lowerFirst)) {
        return {
            command: lowerFirst,
            args: stripped.slice(firstWord.length).trim(),
        };
    }
    if (NUMBER_RE.test(firstWord)) {
        return { command: 'expense', args: stripped };
    }
    return null;
}
//# sourceMappingURL=parse-command.js.map