"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const receipt_finalizer_service_1 = require("../ai/services/receipt-finalizer.service");
const anomaly_detectors_service_1 = require("../anomaly/anomaly-detectors.service");
const anomaly_alert_writer_service_1 = require("../anomaly/anomaly-alert-writer.service");
const price_history_service_1 = require("./price-history.service");
describe('receipt price-check: cross-path agreement (OCR scan-time vs. persisted detector)', () => {
    const now = new Date('2026-07-25T12:00:00Z');
    const merchant = 'Biedronka';
    const currencyCode = 'PLN';
    const priorRow = {
        id: 'item-prior-1',
        canonicalName: 'Kawa',
        unitPrice: 20,
        quantity: 1,
        totalPrice: 20,
        expenseId: 'e-prior-1',
        expense: { date: new Date('2026-07-01'), merchant, currencyCode },
    };
    const selfRow = {
        id: 'item-self',
        canonicalName: 'Kawa',
        unitPrice: 30,
        quantity: 1,
        totalPrice: 30,
        expenseId: 'exp-1',
        expense: { date: now, merchant, currencyCode },
    };
    const makeFakePrisma = (allRows) => ({
        productAlias: { findMany: jest.fn().mockResolvedValue([]) },
        expenseItem: {
            findMany: jest.fn(({ where }) => {
                const excludeId = where.expenseId?.not;
                return Promise.resolve(allRows.filter((r) => (excludeId ? r.expenseId !== excludeId : true)));
            }),
        },
    });
    it('produces identical findings on both paths — and would fail if the exclusion were removed', async () => {
        const ocrPriceHistory = new price_history_service_1.PriceHistoryService(makeFakePrisma([priorRow]), null);
        const ocrService = Object.create(receipt_finalizer_service_1.ReceiptFinalizerService.prototype);
        ocrService.priceHistory = ocrPriceHistory;
        ocrService.logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
        const receipt = {
            merchant,
            currencyCode,
            date: now.toISOString().slice(0, 10),
            receiptItems: [{ description: 'KAWA', canonicalName: 'Kawa', quantity: 1, unitPrice: 30, totalPrice: 30 }],
        };
        const ocrFindings = await ocrService.runPriceCheck('acc-1', receipt);
        const detectorPriceHistory = new price_history_service_1.PriceHistoryService(makeFakePrisma([priorRow, selfRow]), null);
        const anomalyPrisma = {
            anomalyAlert: {
                create: jest.fn().mockResolvedValue({ id: 'alert-1' }),
                count: jest.fn().mockResolvedValue(0),
                update: jest.fn(),
            },
            expenseItem: {
                findMany: jest.fn().mockResolvedValue([{ canonicalName: 'Kawa', quantity: 1, unitPrice: 30, totalPrice: 30 }]),
            },
        };
        const anomalyNotifications = { sendToUser: jest.fn() };
        const anomalyConfig = { get: jest.fn().mockReturnValue(undefined) };
        const alertWriter = new anomaly_alert_writer_service_1.AnomalyAlertWriterService(anomalyPrisma, anomalyNotifications);
        const detectors = new anomaly_detectors_service_1.AnomalyDetectorsService(anomalyPrisma, detectorPriceHistory, anomalyConfig, alertWriter);
        await detectors.detectPriceOvercharge('acc-1', 'user-1', {
            id: 'exp-1',
            merchant,
            description: null,
            amount: 30,
            currencyCode,
            date: now,
            recurringId: null,
            isRecurring: false,
            categoryId: null,
            importBatchId: null,
        });
        const detectorFindings = anomalyPrisma.anomalyAlert.create.mock.calls.length > 0
            ? anomalyPrisma.anomalyAlert.create.mock.calls[0][0].data.params.findings
            : [];
        expect(ocrFindings).toEqual([]);
        expect(detectorFindings).toEqual(ocrFindings);
    });
});
//# sourceMappingURL=receipt-check.util.cross-path.spec.js.map