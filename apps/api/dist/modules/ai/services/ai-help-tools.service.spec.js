"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ai_help_tools_service_1 = require("./ai-help-tools.service");
const ai_tool_schemas_1 = require("./ai-tool-schemas");
describe('AiHelpToolsService', () => {
    const svc = new ai_help_tools_service_1.AiHelpToolsService();
    it('returns matches with deep links and no account data', async () => {
        const r = await svc.executeSearchHelp({ query: 'inflation shield', language: 'en' });
        expect(r.success).toBe(true);
        const matches = r.data.matches;
        expect(matches.length).toBeGreaterThan(0);
        expect(matches[0].deepLink).toMatch(/^\/help\//);
    });
    it('answers in the injected language', async () => {
        const r = await svc.executeSearchHelp({ query: 'как разделить чек', language: 'ru' });
        expect(r.data.matches.length).toBeGreaterThan(0);
        expect(r.data.language).toBe('ru');
    });
    it('returns an honest empty result for gibberish and a missing query', async () => {
        const r = await svc.executeSearchHelp({ query: 'zzqqxxyy' });
        expect(r.data.matches).toEqual([]);
        expect(r.data.note).toMatch(/No help article/);
        expect((await svc.executeSearchHelp({})).data.matches).toEqual([]);
    });
    it('is registered as a read tool (not a write action)', () => {
        expect(ai_tool_schemas_1.AI_TOOL_DEFINITIONS.some((t) => t.function.name === 'search_help')).toBe(true);
        expect(ai_tool_schemas_1.AI_WRITE_ACTION_TYPES.includes('search_help')).toBe(false);
    });
});
//# sourceMappingURL=ai-help-tools.service.spec.js.map