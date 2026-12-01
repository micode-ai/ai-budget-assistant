"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const developer_app_dto_1 = require("./developer-app.dto");
const base = { name: 'Ledger Sync', homepageUrl: 'https://ledger.example.com', redirectUris: ['https://ledger.example.com/cb'] };
function errorsOf(cls, body) {
    return (0, class_validator_1.validateSync)((0, class_transformer_1.plainToInstance)(cls, body), { whitelist: true, forbidNonWhitelisted: true }).flatMap((e) => Object.values(e.constraints ?? {}));
}
describe('developer app DTOs', () => {
    it('accepts a normal app', () => {
        expect(errorsOf(developer_app_dto_1.CreateDeveloperAppDto, base)).toEqual([]);
        expect(errorsOf(developer_app_dto_1.CreateDeveloperAppDto, { ...base, name: 'Księgowość Plus', description: 'Syncs expenses.' })).toEqual([]);
    });
    it.each(['Ledger\nSync', 'Ledger\rSync', 'Led\tger', 'Ledger\u0000', 'Ledger\u2028Sync', 'Ledger\u202ESync'])('rejects control characters / line breaks in the name (%j) with app_name_invalid_characters', (name) => {
        expect(errorsOf(developer_app_dto_1.CreateDeveloperAppDto, { ...base, name }).join(' ')).toContain('app_name_invalid_characters');
    });
    it('rejects control characters / line breaks in the description', () => {
        expect(errorsOf(developer_app_dto_1.CreateDeveloperAppDto, { ...base, description: 'line one\nline two' }).join(' ')).toContain('app_description_invalid_characters');
        expect(errorsOf(developer_app_dto_1.UpdateDeveloperAppDto, { description: 'x\u0007' }).join(' ')).toContain('app_description_invalid_characters');
    });
    it.each([
        'AI Budget',
        'ai budget',
        'AIBUDGET',
        'AI Budżet',
        'ai budzet',
        'A I  Budget',
        'AI-Budget',
        'AI Budget Connector',
        'MiCode',
        'micode tools',
        'Mi Code',
        'ÁI Búdget',
    ])('rejects the reserved name %j with app_name_reserved', (name) => {
        expect(errorsOf(developer_app_dto_1.CreateDeveloperAppDto, { ...base, name }).join(' ')).toContain('app_name_reserved');
        expect(errorsOf(developer_app_dto_1.UpdateDeveloperAppDto, { name }).join(' ')).toContain('app_name_reserved');
    });
    it.each(['My AI Budget helper', 'Budget AI', 'Ledger for AI Budget users'])('allows %j (does not start with a reserved name)', (name) => {
        expect(errorsOf(developer_app_dto_1.CreateDeveloperAppDto, { ...base, name })).toEqual([]);
    });
    it('an explicit null on a required field is a 400, never reaches Prisma', () => {
        for (const field of ['name', 'homepageUrl', 'redirectUris']) {
            expect(errorsOf(developer_app_dto_1.UpdateDeveloperAppDto, { [field]: null }).length).toBeGreaterThan(0);
        }
        expect(errorsOf(developer_app_dto_1.UpdateDeveloperAppDto, {})).toEqual([]);
        expect(errorsOf(developer_app_dto_1.UpdateDeveloperAppDto, { name: 'Renamed' })).toEqual([]);
    });
    it('R13: create rejects a redirect URI with whitespace; update checks structure only (the service checks added URIs)', () => {
        expect(errorsOf(developer_app_dto_1.CreateDeveloperAppDto, { ...base, redirectUris: ['https://x.pl/c b'] }).join(' ')).toContain('redirect URI');
        expect(errorsOf(developer_app_dto_1.UpdateDeveloperAppDto, { redirectUris: ['https://x.pl/c b'] })).toEqual([]);
        expect(errorsOf(developer_app_dto_1.UpdateDeveloperAppDto, { redirectUris: ['http://x.pl/cb'] }).join(' ')).toContain('redirect URI');
        expect(errorsOf(developer_app_dto_1.UpdateDeveloperAppDto, { redirectUris: ['budget://cb'] }).join(' ')).toContain('redirect URI');
    });
});
//# sourceMappingURL=developer-app.dto.spec.js.map