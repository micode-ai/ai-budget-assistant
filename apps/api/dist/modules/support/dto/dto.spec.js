"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const index_1 = require("./index");
const check = (plain) => (0, class_validator_1.validate)((0, class_transformer_1.plainToInstance)(index_1.SendSupportMessageDto, plain));
describe('SendSupportMessageDto', () => {
    it('rejects a missing context', async () => {
        expect((await check({ body: 'Hi' })).length).toBeGreaterThan(0);
    });
    it('rejects a context without platform', async () => {
        expect((await check({ body: 'Hi', context: { appVersion: '1.0.0', locale: 'en' } })).length).toBeGreaterThan(0);
    });
    it('accepts a valid context', async () => {
        expect(await check({ body: ' Hi ', context: { appVersion: '1.0.0', platform: 'ios', locale: 'en' } })).toEqual([]);
    });
});
//# sourceMappingURL=dto.spec.js.map