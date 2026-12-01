"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const bot_commands_1 = require("./bot-commands");
describe('Telegram command menu (ABA-812)', () => {
    it('puts /account first and falls back to English', () => {
        expect((0, bot_commands_1.commandMenu)('ru')[0].command).toBe('account');
        expect((0, bot_commands_1.commandMenu)('xx')).toEqual((0, bot_commands_1.commandMenu)('default'));
    });
    it('registers a default menu and one per language', async () => {
        const setMyCommands = jest.fn().mockResolvedValue(true);
        await (0, bot_commands_1.registerCommandMenu)({ setMyCommands });
        expect(setMyCommands).toHaveBeenCalledWith(expect.any(Array), undefined);
        expect(setMyCommands).toHaveBeenCalledWith(expect.any(Array), { language_code: 'uk' });
    });
});
//# sourceMappingURL=bot-commands.spec.js.map