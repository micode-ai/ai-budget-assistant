"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const index_1 = require("./index");
async function errorsFor(payload) {
    const dto = (0, class_transformer_1.plainToInstance)(index_1.AcquisitionDto, payload);
    const errors = await (0, class_validator_1.validate)(dto);
    return errors.map((e) => e.property);
}
describe('AcquisitionDto.referrerRaw', () => {
    it('accepts a real Play referrer string, which the 20-char SAFE charset would reject', async () => {
        await expect(errorsFor({ referrerRaw: 'utm_source=google-play&utm_medium=organic&gclid=a.b_c' })).resolves.toEqual([]);
    });
    it('accepts the field being absent — most callers have no referrer', async () => {
        await expect(errorsFor({ src: 'blog' })).resolves.toEqual([]);
    });
    it('rejects a string over 200 characters rather than storing an unbounded blob', async () => {
        await expect(errorsFor({ referrerRaw: 'a'.repeat(201) })).resolves.toEqual(['referrerRaw']);
    });
    it('still holds the four label columns to the strict charset', async () => {
        await expect(errorsFor({ src: 'has space' })).resolves.toEqual(['src']);
    });
});
//# sourceMappingURL=acquisition.dto.spec.js.map