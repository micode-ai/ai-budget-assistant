"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const index_1 = require("./index");
const registry_1 = require("../parsers/registry");
describe('BankImportCommitBodyDto.bankId', () => {
    const errorsFor = async (bankId) => (0, class_validator_1.validate)((0, class_transformer_1.plainToInstance)(index_1.BankImportCommitBodyDto, { rows: [], bankId }));
    it('accepts every registered parser id, competitor-app migrations included', async () => {
        for (const { id } of registry_1.PARSERS) {
            expect(await errorsFor(id)).toHaveLength(0);
        }
        expect(registry_1.PARSERS.map((p) => p.id)).toEqual(expect.arrayContaining(['monefy', 'wallet', 'moneymanager']));
    });
    it('rejects an id no parser has', async () => {
        expect((await errorsFor('not-a-bank')).length).toBeGreaterThan(0);
    });
});
//# sourceMappingURL=commit-body.dto.spec.js.map