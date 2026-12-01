"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const encryption_controller_1 = require("./encryption.controller");
describe('EncryptionController — path account access (ABA-807)', () => {
    const req = { user: { id: 'u1' } };
    const denied = new Error('Not a member of this account');
    let service;
    let controller;
    beforeEach(() => {
        service = {
            assertAccountAccess: jest.fn().mockRejectedValue(denied),
            enableAccountEncryption: jest.fn(), getAccountKey: jest.fn(), getAccountEncryptionStatus: jest.fn(),
            grantKey: jest.fn(), getPendingGrants: jest.fn(), rotateAccountKey: jest.fn(), getMemberPublicKeys: jest.fn(),
        };
        controller = new encryption_controller_1.EncryptionController(service);
    });
    const owner = [
        ['enable', () => controller.enableAccountEncryption(req, 'v', {}), 'enableAccountEncryption'],
        ['grant-key', () => controller.grantKey(req, 'v', {}), 'grantKey'],
        ['pending-grants', () => controller.getPendingGrants(req, 'v'), 'getPendingGrants'],
        ['rotate-key', () => controller.rotateAccountKey(req, 'v', {}), 'rotateAccountKey'],
    ];
    const member = [
        ['key', () => controller.getAccountKey(req, 'v'), 'getAccountKey'],
        ['status', () => controller.getAccountEncryptionStatus(req, 'v'), 'getAccountEncryptionStatus'],
        ['public-keys', () => controller.getMemberPublicKeys(req, 'v'), 'getMemberPublicKeys'],
    ];
    it.each(owner)('%s requires the owner role on the path account and stops when refused', async (_n, call, method) => {
        await expect(call()).rejects.toBe(denied);
        expect(service.assertAccountAccess).toHaveBeenCalledWith('v', 'u1', 'owner');
        expect(service[method]).not.toHaveBeenCalled();
    });
    it.each(member)('%s requires membership of the path account and stops when refused', async (_n, call, method) => {
        await expect(call()).rejects.toBe(denied);
        expect(service.assertAccountAccess).toHaveBeenCalledWith('v', 'u1');
        expect(service[method]).not.toHaveBeenCalled();
    });
});
//# sourceMappingURL=encryption.controller.spec.js.map