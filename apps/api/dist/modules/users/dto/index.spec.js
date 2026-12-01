"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const index_1 = require("./index");
function flattenConstraintKeys(errors) {
    const keys = [];
    for (const e of errors) {
        if (e.constraints)
            keys.push(...Object.keys(e.constraints));
        if (e.children?.length)
            keys.push(...flattenConstraintKeys(e.children));
    }
    return keys;
}
describe('ReplaceUserPaymentMethodsDto — class-validator decorators (isolated per-constraint)', () => {
    it('passes validation for a valid, distinct, in-limit list', async () => {
        const dto = (0, class_transformer_1.plainToInstance)(index_1.ReplaceUserPaymentMethodsDto, {
            paymentMethods: [
                { method: 'revolut', handle: 'rev-handle' },
                { method: 'blik', handle: '+48 123 456 789' },
            ],
        });
        const errors = await (0, class_validator_1.validate)(dto);
        expect(errors).toEqual([]);
    });
    it('passes validation for an empty list', async () => {
        const dto = (0, class_transformer_1.plainToInstance)(index_1.ReplaceUserPaymentMethodsDto, { paymentMethods: [] });
        const errors = await (0, class_validator_1.validate)(dto);
        expect(errors).toEqual([]);
    });
    it('flags more than 5 entries with an arrayMaxSize constraint', async () => {
        const dto = (0, class_transformer_1.plainToInstance)(index_1.ReplaceUserPaymentMethodsDto, {
            paymentMethods: [
                { method: 'revolut', handle: 'h1' },
                { method: 'paypal', handle: 'h2' },
                { method: 'blik', handle: 'h3' },
                { method: 'cash', handle: 'h4' },
                { method: 'other', handle: 'h5' },
                { method: 'revolut', handle: 'h6' },
            ],
        });
        const errors = await (0, class_validator_1.validate)(dto);
        expect(flattenConstraintKeys(errors)).toContain('arrayMaxSize');
    });
    it('flags a duplicate method with an arrayUnique constraint', async () => {
        const dto = (0, class_transformer_1.plainToInstance)(index_1.ReplaceUserPaymentMethodsDto, {
            paymentMethods: [
                { method: 'revolut', handle: 'h1' },
                { method: 'revolut', handle: 'h2' },
            ],
        });
        const errors = await (0, class_validator_1.validate)(dto);
        expect(flattenConstraintKeys(errors)).toContain('arrayUnique');
    });
    it('flags a malformed handle (disallowed characters) with a matches constraint', async () => {
        const dto = (0, class_transformer_1.plainToInstance)(index_1.ReplaceUserPaymentMethodsDto, {
            paymentMethods: [{ method: 'revolut', handle: '<script>alert(1)</script>' }],
        });
        const errors = await (0, class_validator_1.validate)(dto);
        expect(flattenConstraintKeys(errors)).toContain('matches');
    });
    it('flags an unknown method value with an isIn constraint', async () => {
        const dto = (0, class_transformer_1.plainToInstance)(index_1.ReplaceUserPaymentMethodsDto, {
            paymentMethods: [{ method: 'venmo', handle: 'h1' }],
        });
        const errors = await (0, class_validator_1.validate)(dto);
        expect(flattenConstraintKeys(errors)).toContain('isIn');
    });
});
describe('UpdateVoiceDigestDto — null is not "absent"', () => {
    async function errorsFor(body) {
        return (0, class_validator_1.validate)((0, class_transformer_1.plainToInstance)(index_1.UpdateVoiceDigestDto, body));
    }
    it.each([['enabled'], ['day'], ['hour'], ['channel']])('rejects %s: null', async (field) => {
        const errors = await errorsFor({ [field]: null });
        expect(errors.map((e) => e.property)).toContain(field);
    });
    it('accepts an empty body and absent fields', async () => {
        expect(await errorsFor({})).toHaveLength(0);
    });
    it('accepts a full valid body', async () => {
        expect(await errorsFor({ enabled: true, day: 1, hour: 8, channel: 'telegram' })).toHaveLength(0);
    });
});
//# sourceMappingURL=index.spec.js.map