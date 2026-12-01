"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImportBankDedupService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const anomaly_helpers_util_1 = require("../anomaly/anomaly-helpers.util");
const merchants_pl_1 = require("./merchants/merchants-pl");
const fx_pairing_1 = require("./utils/fx-pairing");
const build_external_ref_1 = require("./utils/build-external-ref");
let ImportBankDedupService = class ImportBankDedupService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async buildPreviewResponse(accountId, parser, parsedRows, parseErrors, fingerprint) {
        const withRefs = parsedRows.map((r) => ({
            ...r,
            merchant: (0, merchants_pl_1.normalizeMerchantPL)(r.merchant),
            externalRef: (0, build_external_ref_1.buildExternalRef)(parser.id, r),
            alreadyImported: false,
        }));
        const paired = (0, build_external_ref_1.disambiguateRepeatedRefs)((0, fx_pairing_1.pairFxRows)(withRefs, parser.id));
        const refs = paired.map((r) => r.externalRef);
        const [exExp, exInc, exFx] = await Promise.all([
            this.prisma.expense.findMany({
                where: { accountId, externalRef: { in: refs } },
                select: { externalRef: true },
            }),
            this.prisma.income.findMany({
                where: { accountId, externalRef: { in: refs } },
                select: { externalRef: true },
            }),
            this.prisma.currencyExchange.findMany({
                where: { accountId, externalRef: { in: refs } },
                select: { externalRef: true },
            }),
        ]);
        const seen = new Set([
            ...exExp.map((e) => e.externalRef),
            ...exInc.map((e) => e.externalRef),
            ...exFx.map((e) => e.externalRef),
        ]);
        for (const r of paired) {
            if (seen.has(r.externalRef))
                r.alreadyImported = true;
        }
        await this.flagContentDuplicates(accountId, paired);
        await this.flagPossibleMerges(accountId, paired);
        return {
            status: 'parsed',
            detectedBankId: parser.id,
            totalRows: paired.length,
            importable: paired.filter((r) => !r.alreadyImported).length,
            skipped: paired.filter((r) => r.alreadyImported).length,
            parseErrors,
            rows: paired,
            headerFingerprint: fingerprint,
        };
    }
    async flagContentDuplicates(accountId, rows) {
        const candidates = rows.filter((r) => r.kind !== 'fx');
        if (candidates.length === 0)
            return;
        const isoDates = [...new Set(candidates.map((r) => r.date))].filter(Boolean).sort();
        if (isoDates.length === 0)
            return;
        const dateFilter = { in: isoDates.map((d) => new Date(d)) };
        const [exps, incs] = await Promise.all([
            this.prisma.expense.findMany({
                where: { accountId, isDeleted: false, date: dateFilter },
                select: { date: true, amount: true, currencyCode: true },
            }),
            this.prisma.income.findMany({
                where: { accountId, isDeleted: false, date: dateFilter },
                select: { date: true, amount: true, currencyCode: true },
            }),
        ]);
        const keyOf = (isoDate, signedCents, currency) => `${isoDate}|${signedCents}|${currency}`;
        const toIso = (d) => new Date(d).toISOString().slice(0, 10);
        const cents = (amount, sign) => Math.round(sign * Number(amount) * 100);
        const counts = new Map();
        const bump = (k, by) => counts.set(k, (counts.get(k) ?? 0) + by);
        for (const e of exps)
            bump(keyOf(toIso(e.date), cents(e.amount, -1), e.currencyCode), 1);
        for (const i of incs)
            bump(keyOf(toIso(i.date), cents(i.amount, 1), i.currencyCode), 1);
        const rowKey = (r) => keyOf(r.date, cents(r.amount, r.kind === 'expense' ? -1 : 1), r.currencyCode);
        for (const r of candidates) {
            if (!r.alreadyImported)
                continue;
            const k = rowKey(r);
            if ((counts.get(k) ?? 0) > 0)
                bump(k, -1);
        }
        for (const r of candidates) {
            if (r.alreadyImported)
                continue;
            const k = rowKey(r);
            if ((counts.get(k) ?? 0) > 0) {
                r.alreadyImported = true;
                bump(k, -1);
            }
        }
    }
    async flagPossibleMerges(accountId, rows) {
        const eligible = rows.filter((r) => !r.alreadyImported && r.kind === 'expense');
        if (eligible.length === 0)
            return;
        const isoDates = [...new Set(eligible.map((r) => r.date))].filter(Boolean).sort();
        if (isoDates.length === 0)
            return;
        const allMs = isoDates.map((d) => new Date(d).getTime());
        const minDate = new Date(Math.min(...allMs) - anomaly_helpers_util_1.DUP_DAY_MS);
        const maxDate = new Date(Math.max(...allMs) + anomaly_helpers_util_1.DUP_DAY_MS);
        const existing = await this.prisma.expense.findMany({
            where: { accountId, isDeleted: false, date: { gte: minDate, lte: maxDate } },
            select: { id: true, date: true, merchant: true, description: true, currencyCode: true },
        });
        for (const r of eligible) {
            const label = (0, anomaly_helpers_util_1.expensePayee)({ merchant: r.merchant, description: r.description });
            if (!label)
                continue;
            const rowDateMs = new Date(r.date).getTime();
            const matches = existing.filter((e) => (0, anomaly_helpers_util_1.expensePayee)({ merchant: e.merchant, description: e.description }) === label &&
                e.currencyCode !== r.currencyCode &&
                Math.abs(new Date(e.date).getTime() - rowDateMs) <= anomaly_helpers_util_1.DUP_DAY_MS);
            if (matches.length > 0) {
                r.possibleMerge = true;
                r.mergeCandidateIds = matches.map((m) => m.id);
            }
        }
    }
    async dropDuplicateRows(accountId, rows) {
        const refs = Array.from(new Set(rows.map((r) => r.externalRef).filter((r) => !!r)));
        const existing = new Set();
        if (refs.length) {
            const [exExp, exInc, exFx] = await Promise.all([
                this.prisma.expense.findMany({ where: { accountId, externalRef: { in: refs } }, select: { externalRef: true } }),
                this.prisma.income.findMany({ where: { accountId, externalRef: { in: refs } }, select: { externalRef: true } }),
                this.prisma.currencyExchange.findMany({ where: { accountId, externalRef: { in: refs } }, select: { externalRef: true } }),
            ]);
            for (const e of [...exExp, ...exInc, ...exFx]) {
                if (e.externalRef)
                    existing.add(e.externalRef);
            }
        }
        const seen = new Set();
        const out = [];
        for (const row of rows) {
            const ref = row.externalRef;
            if (ref) {
                if (existing.has(ref) || seen.has(ref))
                    continue;
                seen.add(ref);
            }
            out.push(row);
        }
        return out;
    }
};
exports.ImportBankDedupService = ImportBankDedupService;
exports.ImportBankDedupService = ImportBankDedupService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ImportBankDedupService);
//# sourceMappingURL=import-bank-dedup.service.js.map