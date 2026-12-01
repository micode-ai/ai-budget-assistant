"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const signature_service_1 = require("./signature.service");
const MAPPING = { date: 'Data', amount: 'Kwota', description: 'Opis' };
describe('isQuarantined', () => {
    it('is false when corrections do not outnumber confirmations', () => {
        expect((0, signature_service_1.isQuarantined)({ confirmedCount: 0, correctedCount: 0 })).toBe(false);
        expect((0, signature_service_1.isQuarantined)({ confirmedCount: 3, correctedCount: 3 })).toBe(false);
    });
    it('is true once corrections outnumber confirmations', () => {
        expect((0, signature_service_1.isQuarantined)({ confirmedCount: 0, correctedCount: 1 })).toBe(true);
        expect((0, signature_service_1.isQuarantined)({ confirmedCount: 2, correctedCount: 5 })).toBe(true);
    });
});
describe('SignatureService', () => {
    const prisma = {
        bankStatementSignature: {
            findUnique: jest.fn(),
            upsert: jest.fn(),
            update: jest.fn(),
        },
    };
    const service = new signature_service_1.SignatureService(prisma);
    beforeEach(() => jest.clearAllMocks());
    it('returns a stored signature', async () => {
        prisma.bankStatementSignature.findUnique.mockResolvedValue({
            mapping: MAPPING, delimiter: ';', amountFormat: 'polish', dateFormat: 'auto',
            bankLabel: 'mBank', confirmedCount: 2, correctedCount: 0,
        });
        await expect(service.find('fp')).resolves.toEqual({
            mapping: MAPPING, delimiter: ';', amountFormat: 'polish', dateFormat: 'auto', bankLabel: 'mBank',
        });
    });
    it('returns null when nothing is stored', async () => {
        prisma.bankStatementSignature.findUnique.mockResolvedValue(null);
        await expect(service.find('fp')).resolves.toBeNull();
    });
    it('returns null for a quarantined signature', async () => {
        prisma.bankStatementSignature.findUnique.mockResolvedValue({
            mapping: MAPPING, confirmedCount: 1, correctedCount: 4,
        });
        await expect(service.find('fp')).resolves.toBeNull();
    });
    it('upserts without resetting the counters on an existing, non-quarantined row', async () => {
        prisma.bankStatementSignature.findUnique.mockResolvedValue({ confirmedCount: 3, correctedCount: 1 });
        await service.record({ headerFingerprint: 'fp', mapping: MAPPING, delimiter: ',' });
        const arg = prisma.bankStatementSignature.upsert.mock.calls[0][0];
        expect(arg.where).toEqual({ headerFingerprint: 'fp' });
        expect(arg.create).toMatchObject({ headerFingerprint: 'fp', confirmedCount: 0, correctedCount: 0 });
        expect(arg.update).not.toHaveProperty('confirmedCount');
        expect(arg.update).not.toHaveProperty('correctedCount');
    });
    it('upserts without resetting the counters when there is no existing row yet', async () => {
        prisma.bankStatementSignature.findUnique.mockResolvedValue(null);
        await service.record({ headerFingerprint: 'fp', mapping: MAPPING, delimiter: ',' });
        const arg = prisma.bankStatementSignature.upsert.mock.calls[0][0];
        expect(arg.update).not.toHaveProperty('confirmedCount');
        expect(arg.update).not.toHaveProperty('correctedCount');
    });
    it('resets both counters to zero when re-recording an already-quarantined signature', async () => {
        prisma.bankStatementSignature.findUnique.mockResolvedValue({ confirmedCount: 1, correctedCount: 4 });
        await service.record({ headerFingerprint: 'fp', mapping: MAPPING, delimiter: ',' });
        const arg = prisma.bankStatementSignature.upsert.mock.calls[0][0];
        expect(arg.update).toMatchObject({ confirmedCount: 0, correctedCount: 0 });
    });
    it('quarantines once corrections outnumber confirmations, and clears when the fingerprint is re-recorded', async () => {
        const row = {
            confirmedCount: 0,
            correctedCount: 0,
        };
        prisma.bankStatementSignature.findUnique.mockImplementation(async () => ({ ...row }));
        prisma.bankStatementSignature.update.mockImplementation(async ({ data }) => {
            const [field] = Object.keys(data);
            row[field] += data[field].increment;
        });
        prisma.bankStatementSignature.upsert.mockImplementation(async ({ update }) => {
            Object.assign(row, update);
        });
        await service.confirm('fp');
        await service.confirm('fp');
        await service.markCorrected('fp');
        await service.markCorrected('fp');
        await service.markCorrected('fp');
        await expect(service.find('fp')).resolves.toBeNull();
        await service.record({ headerFingerprint: 'fp', mapping: MAPPING });
        expect(row.confirmedCount).toBe(0);
        expect(row.correctedCount).toBe(0);
        await expect(service.find('fp')).resolves.not.toBeNull();
    });
    it('increments confirmations', async () => {
        await service.confirm('fp');
        expect(prisma.bankStatementSignature.update).toHaveBeenCalledWith({
            where: { headerFingerprint: 'fp' },
            data: { confirmedCount: { increment: 1 } },
        });
    });
    it('increments corrections', async () => {
        await service.markCorrected('fp');
        expect(prisma.bankStatementSignature.update).toHaveBeenCalledWith({
            where: { headerFingerprint: 'fp' },
            data: { correctedCount: { increment: 1 } },
        });
    });
    it('never throws when the row to increment is gone', async () => {
        prisma.bankStatementSignature.update.mockRejectedValue(new Error('P2025'));
        await expect(service.confirm('missing')).resolves.toBeUndefined();
    });
});
//# sourceMappingURL=signature.service.spec.js.map