"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const dto_1 = require("./dto");
describe('restore-credentials DTOs under the global ValidationPipe', () => {
    const pipe = new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
    });
    it('leaves a realistic nested registration response payload intact', async () => {
        const payload = {
            response: {
                id: 'credential-id-123',
                rawId: 'cmF3SWQ',
                response: {
                    clientDataJSON: 'eyJ0eXBlIjoid2ViYXV0aG4uY3JlYXRlIn0',
                    attestationObject: 'o2NmbXRkbm9uZQ',
                    transports: ['internal'],
                    publicKeyAlgorithm: -7,
                    publicKey: 'cHVibGljS2V5Qnl0ZXM',
                    authenticatorData: 'YXV0aGVudGljYXRvckRhdGE',
                },
                authenticatorAttachment: 'platform',
                clientExtensionResults: {},
                type: 'public-key',
            },
        };
        const result = await pipe.transform(payload, {
            type: 'body',
            metatype: dto_1.VerifyRestoreRegistrationDto,
            data: '',
        });
        expect(result).toBeInstanceOf(dto_1.VerifyRestoreRegistrationDto);
        expect(result.response).toEqual(payload.response);
        expect(result.response.response.clientDataJSON).toBe(payload.response.response.clientDataJSON);
        expect(result.response.response.transports).toEqual(['internal']);
        expect(Object.keys(result.response)).toEqual(Object.keys(payload.response));
        expect(Object.keys(result.response.response)).toEqual(Object.keys(payload.response.response));
    });
    it('leaves a realistic nested authentication response payload intact', async () => {
        const payload = {
            response: {
                id: 'credential-id-456',
                rawId: 'cmF3SWQ0NTY',
                response: {
                    clientDataJSON: 'eyJ0eXBlIjoid2ViYXV0aG4uZ2V0In0',
                    authenticatorData: 'dGVzdC1hdXRoZW50aWNhdG9yLWRhdGE',
                    signature: 'dGVzdC1zaWduYXR1cmU',
                    userHandle: 'dXNlci1oYW5kbGU',
                },
                authenticatorAttachment: 'platform',
                clientExtensionResults: {},
                type: 'public-key',
            },
        };
        const result = await pipe.transform(payload, {
            type: 'body',
            metatype: dto_1.VerifyRestoreAuthenticationDto,
            data: '',
        });
        expect(result).toBeInstanceOf(dto_1.VerifyRestoreAuthenticationDto);
        expect(result.response).toEqual(payload.response);
        expect(result.response.response.signature).toBe(payload.response.response.signature);
        expect(Object.keys(result.response)).toEqual(Object.keys(payload.response));
        expect(Object.keys(result.response.response)).toEqual(Object.keys(payload.response.response));
    });
    it('still rejects a genuinely unknown top-level field (forbidNonWhitelisted stays enforced)', async () => {
        const payload = {
            response: { id: 'x', rawId: 'y', response: {}, clientExtensionResults: {}, type: 'public-key' },
            extraTopLevelField: 'should not be allowed',
        };
        await expect(pipe.transform(payload, {
            type: 'body',
            metatype: dto_1.VerifyRestoreRegistrationDto,
            data: '',
        })).rejects.toThrow();
    });
});
//# sourceMappingURL=restore-credentials-validation-pipe.spec.js.map