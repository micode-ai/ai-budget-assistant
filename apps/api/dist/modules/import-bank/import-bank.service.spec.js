"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const testing_1 = require("@nestjs/testing");
const prisma_service_1 = require("../../database/prisma.service");
const import_bank_service_1 = require("./import-bank.service");
const ai_preview_service_1 = require("./ai-preview.service");
const ai_pdf_service_1 = require("./ai-pdf.service");
const import_bank_dedup_service_1 = require("./import-bank-dedup.service");
const import_batches_service_1 = require("../import-batches/import-batches.service");
const mapping_service_1 = require("./mapping/mapping.service");
const telegram_service_1 = require("../telegram/telegram.service");
const anomaly_service_1 = require("../anomaly/anomaly.service");
const merchant_rules_service_1 = require("../merchant-rules/merchant-rules.service");
const signature_service_1 = require("./ai/signature.service");
const statement_ai_service_1 = require("./ai/statement-ai.service");
const subscriptions_service_1 = require("../subscriptions/subscriptions.service");
const usage_tracking_service_1 = require("../subscriptions/usage-tracking.service");
const cache_service_1 = require("../../common/cache/cache.service");
const header_fingerprint_1 = require("./utils/header-fingerprint");
const MBANK_CSV = [
    '#Data operacji;#Data księgowania;#Opis operacji;#Tytuł;#Nadawca/Odbiorca;#Numer konta;#Kwota;#Saldo po operacji',
    '2026-01-16;2026-01-16;PLATNOSC KARTA;Zakupy;BIEDRONKA;PL999;-87,45 PLN;3113,05 PLN',
].join('\n');
describe('ImportBankService.parsePreview', () => {
    let service;
    const prisma = {
        expense: { findMany: jest.fn().mockResolvedValue([]) },
        income: { findMany: jest.fn().mockResolvedValue([]) },
        currencyExchange: { findMany: jest.fn().mockResolvedValue([]) },
        csvImportMapping: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const mapping = {
        findByFingerprint: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'mapping-1' }),
        rekey: jest.fn().mockResolvedValue(undefined),
    };
    const telegram = {
        sendMessage: jest.fn().mockResolvedValue(true),
        sendDocument: jest.fn().mockResolvedValue(true),
    };
    const importBatches = {
        createBatch: jest.fn().mockResolvedValue('batch-1'),
        finalizeBatch: jest.fn().mockResolvedValue(undefined),
    };
    const anomaly = { checkExpenseBatch: jest.fn().mockResolvedValue(undefined) };
    const merchantRules = { getRulesMap: jest.fn().mockResolvedValue(new Map()) };
    const signatures = {
        find: jest.fn().mockResolvedValue(null),
        record: jest.fn(),
        confirm: jest.fn().mockResolvedValue(undefined),
        markCorrected: jest.fn().mockResolvedValue(undefined),
    };
    const ai = {
        isEnabled: jest.fn().mockReturnValue(false),
        inferMapping: jest.fn(),
        extractRows: jest.fn(),
    };
    const subscriptions = { getCurrent: jest.fn(), trackAiUsage: jest.fn() };
    const cache = { get: jest.fn().mockResolvedValue(0), set: jest.fn() };
    beforeEach(async () => {
        jest.clearAllMocks();
        prisma.expense.findMany.mockResolvedValue([]);
        prisma.income.findMany.mockResolvedValue([]);
        prisma.currencyExchange.findMany.mockResolvedValue([]);
        merchantRules.getRulesMap.mockResolvedValue(new Map());
        mapping.findByFingerprint.mockResolvedValue(null);
        signatures.find.mockResolvedValue(null);
        ai.isEnabled.mockReturnValue(false);
        cache.get.mockResolvedValue(0);
        const mod = await testing_1.Test.createTestingModule({
            providers: [
                import_bank_service_1.ImportBankService,
                ai_preview_service_1.ImportBankAiPreviewService,
                ai_pdf_service_1.ImportBankAiPdfService,
                import_bank_dedup_service_1.ImportBankDedupService,
                { provide: prisma_service_1.PrismaService, useValue: prisma },
                { provide: import_batches_service_1.ImportBatchesService, useValue: importBatches },
                { provide: mapping_service_1.MappingService, useValue: mapping },
                { provide: telegram_service_1.TelegramService, useValue: telegram },
                { provide: anomaly_service_1.AnomalyService, useValue: anomaly },
                { provide: merchant_rules_service_1.MerchantRulesService, useValue: merchantRules },
                { provide: signature_service_1.SignatureService, useValue: signatures },
                { provide: statement_ai_service_1.StatementAiService, useValue: ai },
                { provide: subscriptions_service_1.SubscriptionsService, useValue: subscriptions },
                { provide: usage_tracking_service_1.UsageTrackingService, useValue: subscriptions },
                { provide: cache_service_1.CacheService, useValue: cache },
            ],
        }).compile();
        service = mod.get(import_bank_service_1.ImportBankService);
    });
    it('detects mBank and returns parsed status with ImportRow[]', async () => {
        const res = await service.parsePreview('acc-1', 'user-1', Buffer.from(MBANK_CSV, 'utf-8'), {});
        expect(res.status).toBe('parsed');
        expect(res.detectedBankId).toBe('mbank');
        expect(res.rows).toHaveLength(1);
        expect(res.rows[0].externalRef).toMatch(/^bank:mbank:2026-01-16:-8745:/);
    });
    describe('a parser the user picked that parses nothing', () => {
        const MONEFY_CSV = [
            'date;account;category;amount;currency;converted amount;currency;description',
            '16/01/2026;Cash;Food;-12,50;PLN;-12,50;PLN;Lunch',
        ].join('\n');
        it('keeps the picked parser when it reads the file', async () => {
            const res = await service.parsePreview('acc-1', 'user-1', Buffer.from(MBANK_CSV, 'utf-8'), {
                bankId: 'mbank',
            });
            expect(res.status).toBe('parsed');
            expect(res.detectedBankId).toBe('mbank');
        });
        it('re-detects the real format instead of returning an empty preview', async () => {
            const res = await service.parsePreview('acc-1', 'user-1', Buffer.from(MONEFY_CSV, 'utf-8'), {
                bankId: 'moneymanager',
            });
            expect(res.status).toBe('parsed');
            expect(res.detectedBankId).toBe('monefy');
            expect(res.rows).toHaveLength(1);
        });
        it('falls through to the unrecognised-file path when no parser claims it', async () => {
            const text = 'Period;Accounts;Kategoria;Kwota\n2026-01-16;Cash;Food;12,50';
            const res = await service.parsePreview('acc-1', 'user-1', Buffer.from(text, 'utf-8'), {
                bankId: 'moneymanager',
            });
            expect(res.status).toBe('needs_picker');
            expect(res.headers).toContain('Period');
        });
    });
    it('gives repeated identical rows in one file distinct, stable externalRefs', async () => {
        const csv = [
            'date,account,category,amount,currency,converted amount,currency,description',
            '10/03/2020,Cash,Food,-15,RUB,-15,RUB,Bun',
            '10/03/2020,Cash,Food,-30,RUB,-30,RUB,Bread',
            '10/03/2020,Cash,Food,-15,RUB,-15,RUB,Bun',
            '10/03/2020,Cash,Food,-15,RUB,-15,RUB,Bun',
        ].join('\n');
        const first = await service.parsePreview('acc-1', 'user-1', Buffer.from(csv, 'utf-8'), {});
        const again = await service.parsePreview('acc-1', 'user-1', Buffer.from(csv, 'utf-8'), {});
        const refs = first.rows.map((r) => r.externalRef);
        expect(new Set(refs).size).toBe(4);
        expect(first.rows.find((r) => r.idx === 0).externalRef).toMatch(/^bank:monefy:2020-03-10:-1500:[0-9a-f]{8}$/);
        expect(again.rows.map((r) => r.externalRef)).toEqual(refs);
    });
    it('returns needs_picker for unrecognized CSV', async () => {
        const text = 'Col1;Col2\nfoo;bar';
        const res = await service.parsePreview('acc-1', 'user-1', Buffer.from(text, 'utf-8'), {});
        expect(res.status).toBe('needs_picker');
        expect(res.headers).toContain('Col1');
        expect(res.supportedBanks?.map((b) => b.id)).toContain('mbank');
    });
    it('flags a row as already-imported when it matches an existing manual transaction', async () => {
        prisma.expense.findMany.mockImplementation((args) => Promise.resolve(args?.select?.externalRef
            ? []
            : [{ date: new Date('2026-01-16'), amount: 87.45, currencyCode: 'PLN' }]));
        const res = await service.parsePreview('acc-1', 'user-1', Buffer.from(MBANK_CSV, 'utf-8'), {});
        expect(res.rows).toHaveLength(1);
        expect(res.rows[0].alreadyImported).toBe(true);
        expect(res.importable).toBe(0);
        expect(res.skipped).toBe(1);
    });
    it('greedily matches one-to-one: one existing absorbs only one of two identical-amount rows', async () => {
        const twoRows = [
            '#Data operacji;#Data księgowania;#Opis operacji;#Tytuł;#Nadawca/Odbiorca;#Numer konta;#Kwota;#Saldo po operacji',
            '2026-01-16;2026-01-16;PLATNOSC KARTA;Sklep A;X;PL999;-87,45 PLN;1,00 PLN',
            '2026-01-16;2026-01-16;PLATNOSC KARTA;Sklep B;Y;PL999;-87,45 PLN;1,00 PLN',
        ].join('\n');
        prisma.expense.findMany.mockImplementation((args) => Promise.resolve(args?.select?.externalRef
            ? []
            : [{ date: new Date('2026-01-16'), amount: 87.45, currencyCode: 'PLN' }]));
        const res = await service.parsePreview('acc-1', 'user-1', Buffer.from(twoRows, 'utf-8'), {});
        expect(res.rows).toHaveLength(2);
        expect(res.rows.filter((r) => r.alreadyImported)).toHaveLength(1);
        expect(res.importable).toBe(1);
        expect(res.skipped).toBe(1);
    });
    it('ignores rolled-back rows in content dedup, so an undone import can be redone', async () => {
        prisma.expense.findMany.mockImplementation((args) => Promise.resolve(args?.select?.externalRef
            ? []
            : args?.where?.isDeleted === false
                ? []
                : [{ date: new Date('2026-01-16'), amount: 87.45, currencyCode: 'PLN' }]));
        const res = await service.parsePreview('acc-1', 'user-1', Buffer.from(MBANK_CSV, 'utf-8'), {});
        expect(res.rows).toHaveLength(1);
        expect(res.rows[0].alreadyImported).toBe(false);
        expect(res.importable).toBe(1);
        expect(res.skipped).toBe(0);
    });
    it('requestBank forwards bank name + sample file to the ops Telegram chat', async () => {
        const file = { originalname: 'wyciag.pdf', size: 2048, buffer: Buffer.from('%PDF-1.7') };
        const res = await service.requestBank({ name: 'Jan Kowalski', email: 'jan@test.local' }, { bankName: 'Santander', notes: 'CSV export from web' }, file);
        expect(res.ok).toBe(true);
        expect(telegram.sendMessage).toHaveBeenCalledTimes(1);
        const msg = telegram.sendMessage.mock.calls[0][0];
        expect(msg).toContain('Santander');
        expect(msg).toContain('jan@test.local');
        expect(telegram.sendDocument).toHaveBeenCalledWith(file.buffer, 'wyciag.pdf', expect.stringContaining('Santander'));
    });
    it('requestBank works without a file (message only)', async () => {
        const res = await service.requestBank({ name: 'A', email: 'a@test.local' }, { bankName: 'Nest Bank' }, undefined);
        expect(res.ok).toBe(true);
        expect(telegram.sendMessage).toHaveBeenCalledTimes(1);
        expect(telegram.sendDocument).not.toHaveBeenCalled();
    });
    it('commit pre-filters duplicate externalRefs (DB + intra-batch) so the constraint never fires', async () => {
        prisma.expense.findMany.mockImplementation((args) => Promise.resolve((args.where.externalRef?.in ?? []).includes('bank:x:exists') ? [{ externalRef: 'bank:x:exists' }] : []));
        const txExpenseCreateMany = jest.fn(async ({ data }) => ({ count: data.length }));
        const tx = {
            expense: { createMany: txExpenseCreateMany },
            income: { create: jest.fn() },
            currencyExchange: { create: jest.fn() },
        };
        prisma.$transaction = jest.fn(async (cb) => cb(tx));
        const row = (externalRef, amount) => ({
            kind: 'expense',
            externalRef,
            amount,
            currencyCode: 'PLN',
            description: 'x',
            date: '2026-01-01',
            alreadyImported: false,
        });
        const rows = [
            row('bank:x:exists', 10),
            row('bank:x:dup', 20),
            row('bank:x:dup', 20),
            row('bank:x:new', 30),
        ];
        const res = await service.commit('acc-1', 'user-1', { rows });
        expect(txExpenseCreateMany.mock.calls[0][0].data.map((d) => d.externalRef)).toEqual([
            'bank:x:dup',
            'bank:x:new',
        ]);
        expect(res.createdExpenses).toBe(2);
        expect(res.skippedDuplicates).toBe(2);
    });
    it('commits a large file in createMany batches under an explicit transaction timeout', async () => {
        const expenseCreateMany = jest.fn(async ({ data }) => ({ count: data.length }));
        const incomeCreateMany = jest.fn(async ({ data }) => ({ count: data.length }));
        const tx = {
            expense: { create: jest.fn(), createMany: expenseCreateMany },
            income: { create: jest.fn(), createMany: incomeCreateMany },
            currencyExchange: { create: jest.fn(), createMany: jest.fn(async ({ data }) => ({ count: data.length })) },
        };
        const txSpy = jest.fn(async (cb, _opts) => cb(tx));
        prisma.$transaction = txSpy;
        const rows = Array.from({ length: 2500 }, (_, i) => ({
            kind: i % 10 === 0 ? 'income' : 'expense',
            externalRef: `bank:monefy:2020-03-10:${i}:abcdef01`,
            amount: i + 1,
            currencyCode: 'RUB',
            description: `row ${i}`,
            merchant: `row ${i}`,
            date: '2020-03-10',
            alreadyImported: false,
        }));
        const res = await service.commit('acc-1', 'user-1', { rows, bankId: 'monefy' });
        expect(res.createdExpenses).toBe(2250);
        expect(res.createdIncomes).toBe(250);
        expect(tx.expense.create).not.toHaveBeenCalled();
        expect(expenseCreateMany.mock.calls.length).toBeGreaterThan(1);
        for (const [args] of expenseCreateMany.mock.calls)
            expect(args.data.length).toBeLessThanOrEqual(1000);
        expect(txSpy.mock.calls[0][1]).toEqual(expect.objectContaining({ timeout: expect.any(Number) }));
        expect(txSpy.mock.calls[0][1].timeout).toBeGreaterThan(5000);
        expect(anomaly.checkExpenseBatch.mock.calls[0][2]).toHaveLength(2250);
    });
    describe('signature bookkeeping', () => {
        const txStub = () => ({
            expense: { create: jest.fn().mockResolvedValue({ id: 'e-1' }) },
            income: { create: jest.fn() },
            currencyExchange: { create: jest.fn() },
        });
        const STORED_MAPPING = { date: 'Date', amount: 'Amount', description: 'Description' };
        it('confirms a plain AI-import commit that carries no mapping at all', async () => {
            prisma.$transaction = jest.fn(async (cb) => cb(txStub()));
            await service.commit('acc-1', 'user-1', { rows: [], headerFingerprint: 'fp-1' });
            expect(signatures.confirm).toHaveBeenCalledWith('fp-1');
            expect(signatures.markCorrected).not.toHaveBeenCalled();
        });
        it('confirms when the commit mapping matches the stored signature (tapped through unchanged)', async () => {
            prisma.$transaction = jest.fn(async (cb) => cb(txStub()));
            signatures.find.mockResolvedValueOnce({ mapping: STORED_MAPPING });
            await service.commit('acc-1', 'user-1', {
                rows: [],
                headerFingerprint: 'fp-2',
                mapping: { ...STORED_MAPPING },
            });
            expect(signatures.find).toHaveBeenCalledWith('fp-2');
            expect(signatures.confirm).toHaveBeenCalledWith('fp-2');
            expect(signatures.markCorrected).not.toHaveBeenCalled();
        });
        it('marks corrected when the commit mapping differs from the stored signature — even without saveMapping', async () => {
            prisma.$transaction = jest.fn(async (cb) => cb(txStub()));
            signatures.find.mockResolvedValueOnce({ mapping: STORED_MAPPING });
            await service.commit('acc-1', 'user-1', {
                rows: [],
                headerFingerprint: 'fp-3',
                mapping: { date: 'Data', amount: 'Amount', description: 'Description' },
            });
            expect(mapping.create).not.toHaveBeenCalled();
            expect(signatures.markCorrected).toHaveBeenCalledWith('fp-3');
            expect(signatures.confirm).not.toHaveBeenCalled();
        });
        it('still creates the saved mapping AND marks corrected when the client also saves its own override', async () => {
            prisma.$transaction = jest.fn(async (cb) => cb(txStub()));
            signatures.find.mockResolvedValueOnce({ mapping: STORED_MAPPING });
            await service.commit('acc-1', 'user-1', {
                rows: [],
                headerFingerprint: 'fp-4',
                mapping: { date: 'Data', amount: 'Amount', description: 'Description' },
                saveMapping: { name: 'My bank' },
            });
            expect(mapping.create).toHaveBeenCalledTimes(1);
            expect(signatures.markCorrected).toHaveBeenCalledWith('fp-4');
            expect(signatures.confirm).not.toHaveBeenCalled();
        });
        it('confirms when there is no stored signature at all (a manually-mapped file that was never AI-inferred)', async () => {
            prisma.$transaction = jest.fn(async (cb) => cb(txStub()));
            signatures.find.mockResolvedValueOnce(null);
            await service.commit('acc-1', 'user-1', {
                rows: [],
                headerFingerprint: 'fp-5',
                mapping: STORED_MAPPING,
            });
            expect(signatures.confirm).toHaveBeenCalledWith('fp-5');
            expect(signatures.markCorrected).not.toHaveBeenCalled();
        });
        it('calls neither confirm nor markCorrected when headerFingerprint is absent', async () => {
            prisma.$transaction = jest.fn(async (cb) => cb(txStub()));
            await service.commit('acc-1', 'user-1', { rows: [] });
            expect(signatures.confirm).not.toHaveBeenCalled();
            expect(signatures.markCorrected).not.toHaveBeenCalled();
        });
        it('a real SignatureService quarantines after one correction, and the next commit confirms once find() goes null', async () => {
            const row = {
                mapping: STORED_MAPPING,
                confirmedCount: 0,
                correctedCount: 0,
            };
            const sigPrisma = {
                bankStatementSignature: {
                    findUnique: jest.fn(async () => ({ ...row })),
                    update: jest.fn(async ({ data }) => {
                        const [field] = Object.keys(data);
                        row[field] += data[field].increment;
                    }),
                },
            };
            const realSignatures = new signature_service_1.SignatureService(sigPrisma);
            const mod = await testing_1.Test.createTestingModule({
                providers: [
                    import_bank_service_1.ImportBankService,
                    ai_preview_service_1.ImportBankAiPreviewService,
                    ai_pdf_service_1.ImportBankAiPdfService,
                    import_bank_dedup_service_1.ImportBankDedupService,
                    { provide: prisma_service_1.PrismaService, useValue: prisma },
                    { provide: import_batches_service_1.ImportBatchesService, useValue: importBatches },
                    { provide: mapping_service_1.MappingService, useValue: mapping },
                    { provide: telegram_service_1.TelegramService, useValue: telegram },
                    { provide: anomaly_service_1.AnomalyService, useValue: anomaly },
                    { provide: merchant_rules_service_1.MerchantRulesService, useValue: merchantRules },
                    { provide: signature_service_1.SignatureService, useValue: realSignatures },
                    { provide: statement_ai_service_1.StatementAiService, useValue: ai },
                    { provide: subscriptions_service_1.SubscriptionsService, useValue: subscriptions },
                    { provide: usage_tracking_service_1.UsageTrackingService, useValue: subscriptions },
                    { provide: cache_service_1.CacheService, useValue: cache },
                ],
            }).compile();
            const svc = mod.get(import_bank_service_1.ImportBankService);
            prisma.$transaction = jest.fn(async (cb) => cb(txStub()));
            const differentMapping = { date: 'Data', amount: 'Amount', description: 'Description' };
            const commitOnce = () => svc.commit('acc-1', 'user-1', { rows: [], headerFingerprint: 'fp-q', mapping: differentMapping });
            await commitOnce();
            expect(row).toMatchObject({ confirmedCount: 0, correctedCount: 1 });
            await commitOnce();
            expect(row).toMatchObject({ confirmedCount: 1, correctedCount: 1 });
        });
    });
    describe('legacy fingerprint fallback for saved mappings', () => {
        it('retries the pre-sniffing (";"-only) fingerprint on a miss, uses the row, and re-keys it', async () => {
            const csv = 'Date,Amount,Description\n2026-01-15,-50.00,Sklep';
            const legacyFingerprint = (0, header_fingerprint_1.headerFingerprint)(['Date,Amount,Description']);
            const savedRow = {
                id: 'mapping-legacy',
                bankId: 'universal',
                mapping: { date: 'Date', amount: 'Amount', description: 'Description' },
            };
            mapping.findByFingerprint.mockImplementation(async (_accountId, fp) => fp === legacyFingerprint ? savedRow : null);
            const res = await service.parsePreview('acc-1', 'user-1', Buffer.from(csv, 'utf-8'), {});
            expect(res.status).toBe('parsed');
            expect(res.detectedBankId).toBe('universal');
            expect(mapping.findByFingerprint).toHaveBeenCalledTimes(2);
            expect(mapping.findByFingerprint.mock.calls[1][1]).toBe(legacyFingerprint);
            expect(mapping.rekey).toHaveBeenCalledWith('mapping-legacy', expect.any(String));
            expect(mapping.rekey.mock.calls[0][1]).not.toBe(legacyFingerprint);
        });
        it('does not retry when the sniffed delimiter is already ";" (fingerprints would be identical)', async () => {
            const csv = 'Date;Amount;Description\n2026-01-15;-50,00;Sklep';
            mapping.findByFingerprint.mockResolvedValue(null);
            await service.parsePreview('acc-1', 'user-1', Buffer.from(csv, 'utf-8'), {});
            expect(mapping.findByFingerprint).toHaveBeenCalledTimes(1);
            expect(mapping.rekey).not.toHaveBeenCalled();
        });
        it('does not retry when a mapping is already found under the current fingerprint', async () => {
            const csv = 'Date,Amount,Description\n2026-01-15,-50.00,Sklep';
            mapping.findByFingerprint.mockResolvedValue({
                id: 'mapping-current',
                bankId: 'universal',
                mapping: { date: 'Date', amount: 'Amount', description: 'Description' },
            });
            await service.parsePreview('acc-1', 'user-1', Buffer.from(csv, 'utf-8'), {});
            expect(mapping.findByFingerprint).toHaveBeenCalledTimes(1);
            expect(mapping.rekey).not.toHaveBeenCalled();
        });
    });
});
//# sourceMappingURL=import-bank.service.spec.js.map