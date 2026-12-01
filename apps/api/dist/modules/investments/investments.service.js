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
var InvestmentsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvestmentsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const twelve_data_service_1 = require("./twelve-data.service");
let InvestmentsService = InvestmentsService_1 = class InvestmentsService {
    constructor(prisma, twelveData) {
        this.prisma = prisma;
        this.twelveData = twelveData;
        this.logger = new common_1.Logger(InvestmentsService_1.name);
    }
    async searchAssets(query) {
        return this.twelveData.searchAssets(query);
    }
    async resolveHoldingPk(accountId, idOrClientId) {
        const h = await this.prisma.portfolioHolding.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
            select: { id: true },
        });
        return h?.id ?? null;
    }
    async getHoldings(accountId) {
        return this.prisma.portfolioHolding.findMany({
            where: { accountId, isDeleted: false },
            include: { asset: true },
            orderBy: { createdAt: 'desc' },
        });
    }
    async createHolding(accountId, userId, dto) {
        const asset = await this.findOrCreateAsset(dto.assetSymbol.toUpperCase(), dto.assetName, dto.assetType, dto.assetExchange, dto.assetCurrency);
        const existing = await this.prisma.portfolioHolding.findUnique({
            where: { accountId_assetId: { accountId, assetId: asset.id } },
        });
        if (existing && !existing.isDeleted) {
            throw new common_1.BadRequestException('Holding for this asset already exists');
        }
        if (existing) {
            return this.prisma.portfolioHolding.update({
                where: { id: existing.id },
                data: {
                    isDeleted: false,
                    notes: dto.notes,
                    syncVersion: { increment: 1 },
                },
                include: { asset: true },
            });
        }
        return this.prisma.portfolioHolding.create({
            data: {
                accountId,
                userId,
                clientId: dto.localId,
                assetId: asset.id,
                notes: dto.notes,
            },
            include: { asset: true },
        });
    }
    async removeHolding(accountId, holdingId) {
        const resolvedId = await this.resolveHoldingPk(accountId, holdingId);
        if (!resolvedId) {
            throw new common_1.NotFoundException('Holding not found');
        }
        await this.prisma.$transaction([
            this.prisma.investmentTransaction.updateMany({
                where: { holdingId: resolvedId, isDeleted: false },
                data: { isDeleted: true, syncVersion: { increment: 1 } },
            }),
            this.prisma.portfolioHolding.update({
                where: { id: resolvedId },
                data: {
                    isDeleted: true,
                    quantity: 0,
                    totalInvested: 0,
                    syncVersion: { increment: 1 },
                },
            }),
        ]);
        return { success: true };
    }
    async getTransactions(accountId, holdingId) {
        const where = { accountId, isDeleted: false };
        if (holdingId) {
            const resolvedId = await this.resolveHoldingPk(accountId, holdingId);
            where.holdingId = resolvedId ?? holdingId;
        }
        return this.prisma.investmentTransaction.findMany({
            where,
            orderBy: { date: 'desc' },
        });
    }
    async createTransaction(accountId, userId, dto) {
        const holding = await this.prisma.portfolioHolding.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id: dto.holdingId }, { clientId: dto.holdingId }],
            },
        });
        if (!holding) {
            throw new common_1.NotFoundException('Holding not found');
        }
        const holdingId = holding.id;
        if (dto.type === 'sell') {
            const currentQty = Number(holding.quantity);
            if (dto.quantity > currentQty) {
                throw new common_1.BadRequestException(`Cannot sell ${dto.quantity} units. Only ${currentQty} available.`);
            }
        }
        const totalAmount = dto.quantity * dto.pricePerUnit;
        const fee = dto.fee || 0;
        const existing = await this.prisma.investmentTransaction.findFirst({
            where: { accountId, clientId: dto.localId },
        });
        if (existing) {
            await this.recalculateHolding(holdingId);
            return existing;
        }
        const transaction = await this.prisma.investmentTransaction.create({
            data: {
                holdingId,
                accountId,
                userId,
                clientId: dto.localId,
                type: dto.type,
                quantity: dto.quantity,
                pricePerUnit: dto.pricePerUnit,
                totalAmount: totalAmount + (dto.type === 'buy' ? fee : -fee),
                fee,
                date: new Date(dto.date),
                notes: dto.notes,
            },
        });
        const oldQty = Number(holding.quantity);
        const oldTotalInvested = Number(holding.totalInvested);
        let newQty;
        let newTotalInvested;
        if (dto.type === 'buy') {
            newQty = oldQty + dto.quantity;
            newTotalInvested = oldTotalInvested + dto.quantity * dto.pricePerUnit + fee;
        }
        else {
            const avgCost = oldQty > 0 ? oldTotalInvested / oldQty : 0;
            newQty = oldQty - dto.quantity;
            newTotalInvested = oldTotalInvested - dto.quantity * avgCost;
        }
        const newAvgCost = newQty > 0 ? newTotalInvested / newQty : 0;
        await this.prisma.portfolioHolding.update({
            where: { id: holdingId },
            data: {
                quantity: Math.max(0, newQty),
                averageCostBasis: Math.max(0, newAvgCost),
                totalInvested: Math.max(0, newTotalInvested),
                syncVersion: { increment: 1 },
            },
        });
        return transaction;
    }
    async updateTransaction(accountId, txId, dto) {
        const tx = await this.prisma.investmentTransaction.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id: txId }, { clientId: txId }],
            },
        });
        if (!tx) {
            throw new common_1.NotFoundException('Transaction not found');
        }
        const quantity = dto.quantity ?? Number(tx.quantity);
        const pricePerUnit = dto.pricePerUnit ?? Number(tx.pricePerUnit);
        const fee = dto.fee ?? Number(tx.fee);
        const totalAmount = quantity * pricePerUnit + (tx.type === 'buy' ? fee : -fee);
        const updated = await this.prisma.investmentTransaction.update({
            where: { id: tx.id },
            data: {
                quantity: dto.quantity,
                pricePerUnit: dto.pricePerUnit,
                totalAmount,
                fee: dto.fee,
                date: dto.date ? new Date(dto.date) : undefined,
                notes: dto.notes,
                syncVersion: { increment: 1 },
            },
        });
        await this.recalculateHolding(tx.holdingId);
        return updated;
    }
    async removeTransaction(accountId, txId) {
        const tx = await this.prisma.investmentTransaction.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id: txId }, { clientId: txId }],
            },
        });
        if (!tx) {
            throw new common_1.NotFoundException('Transaction not found');
        }
        await this.prisma.investmentTransaction.update({
            where: { id: tx.id },
            data: { isDeleted: true, syncVersion: { increment: 1 } },
        });
        await this.recalculateHolding(tx.holdingId);
        return { success: true };
    }
    async getPortfolioSummary(accountId) {
        const holdings = await this.prisma.portfolioHolding.findMany({
            where: { accountId, isDeleted: false },
            include: { asset: true },
        });
        if (holdings.length === 0) {
            return {
                summary: {
                    totalValue: 0,
                    totalInvested: 0,
                    totalPnL: 0,
                    totalPnLPercent: 0,
                    dayChange: 0,
                    dayChangePercent: 0,
                    holdings: [],
                },
                lastPriceUpdate: new Date().toISOString(),
            };
        }
        const symbols = holdings.map((h) => h.asset.exchange ? `${h.asset.symbol}:${h.asset.exchange}` : h.asset.symbol);
        const prices = await this.twelveData.getBatchPrices(symbols);
        for (const holding of holdings) {
            const symbolKey = holding.asset.exchange
                ? `${holding.asset.symbol}:${holding.asset.exchange}`
                : holding.asset.symbol;
            const price = prices.get(symbolKey);
            if (price !== undefined) {
                await this.prisma.asset.update({
                    where: { id: holding.asset.id },
                    data: { currentPrice: price, lastPriceUpdate: new Date() },
                });
            }
        }
        let totalValue = 0;
        let totalInvested = 0;
        const holdingSummaries = holdings.map((h) => {
            const symbolKey = h.asset.exchange
                ? `${h.asset.symbol}:${h.asset.exchange}`
                : h.asset.symbol;
            const currentPrice = prices.get(symbolKey) ?? Number(h.asset.currentPrice ?? 0);
            const qty = Number(h.quantity);
            const avgCost = Number(h.averageCostBasis);
            const invested = Number(h.totalInvested);
            const marketValue = qty * currentPrice;
            const pnl = marketValue - invested;
            const pnlPercent = invested > 0 ? (pnl / invested) * 100 : 0;
            totalValue += marketValue;
            totalInvested += invested;
            return {
                holdingId: h.id,
                assetId: h.asset.id,
                symbol: h.asset.symbol,
                name: h.asset.name,
                assetType: h.asset.type,
                quantity: qty,
                averageCostBasis: avgCost,
                currentPrice,
                marketValue,
                totalInvested: invested,
                pnl,
                pnlPercent,
                dayChange: 0,
                dayChangePercent: 0,
                allocationPercent: 0,
            };
        });
        for (const hs of holdingSummaries) {
            hs.allocationPercent = totalValue > 0 ? (hs.marketValue / totalValue) * 100 : 0;
        }
        const totalPnL = totalValue - totalInvested;
        const totalPnLPercent = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;
        return {
            summary: {
                totalValue,
                totalInvested,
                totalPnL,
                totalPnLPercent,
                dayChange: 0,
                dayChangePercent: 0,
                holdings: holdingSummaries,
            },
            lastPriceUpdate: new Date().toISOString(),
        };
    }
    async getPortfolioAnalytics(accountId, dto) {
        const holdings = await this.prisma.portfolioHolding.findMany({
            where: { accountId, isDeleted: false },
            include: { asset: true },
        });
        let days;
        switch (dto.period) {
            case 'week':
                days = 7;
                break;
            case 'month':
                days = 30;
                break;
            case 'quarter':
                days = 90;
                break;
            case 'year':
                days = 365;
                break;
            case 'all':
                days = 1825;
                break;
            default: days = 30;
        }
        const performanceDates = [];
        const performanceValues = [];
        const investedValues = [];
        if (holdings.length > 0) {
            const priceMap = new Map();
            for (const h of holdings) {
                const symbol = h.asset.exchange
                    ? `${h.asset.symbol}:${h.asset.exchange}`
                    : h.asset.symbol;
                let seriesData = await this.twelveData.getTimeSeries(symbol, days);
                for (const point of seriesData) {
                    try {
                        await this.prisma.assetPriceHistory.upsert({
                            where: {
                                assetId_date: {
                                    assetId: h.asset.id,
                                    date: new Date(point.date),
                                },
                            },
                            update: {
                                closePrice: point.close,
                                openPrice: point.open,
                                highPrice: point.high,
                                lowPrice: point.low,
                                volume: point.volume || null,
                            },
                            create: {
                                assetId: h.asset.id,
                                date: new Date(point.date),
                                closePrice: point.close,
                                openPrice: point.open,
                                highPrice: point.high,
                                lowPrice: point.low,
                                volume: point.volume || null,
                            },
                        });
                    }
                    catch {
                    }
                }
                if (seriesData.length === 0) {
                    this.logger.warn(`No time series from API for ${symbol}, falling back to DB cache`);
                    const startDate = new Date();
                    startDate.setDate(startDate.getDate() - days);
                    const cachedPrices = await this.prisma.assetPriceHistory.findMany({
                        where: {
                            assetId: h.asset.id,
                            date: { gte: startDate },
                        },
                        orderBy: { date: 'desc' },
                    });
                    if (cachedPrices.length > 0) {
                        seriesData = cachedPrices.map((p) => ({
                            date: p.date.toISOString().split('T')[0],
                            open: Number(p.openPrice),
                            high: Number(p.highPrice),
                            low: Number(p.lowPrice),
                            close: Number(p.closePrice),
                            volume: Number(p.volume) || 0,
                        }));
                    }
                }
                priceMap.set(h.asset.symbol, new Map(seriesData.map((p) => [p.date, p.close])));
            }
            const allDates = new Set();
            for (const symbolPrices of priceMap.values()) {
                for (const date of symbolPrices.keys()) {
                    allDates.add(date);
                }
            }
            const dates = Array.from(allDates).sort();
            const lastKnownPrice = new Map();
            for (const h of holdings) {
                if (h.asset.currentPrice) {
                    lastKnownPrice.set(h.asset.symbol, Number(h.asset.currentPrice));
                }
            }
            for (const date of dates) {
                let dailyValue = 0;
                let dailyInvested = 0;
                let hasAllPrices = true;
                for (const h of holdings) {
                    const symbolPrices = priceMap.get(h.asset.symbol);
                    const price = symbolPrices?.get(date);
                    if (price) {
                        lastKnownPrice.set(h.asset.symbol, price);
                        dailyValue += Number(h.quantity) * price;
                    }
                    else {
                        const fallbackPrice = lastKnownPrice.get(h.asset.symbol);
                        if (fallbackPrice) {
                            dailyValue += Number(h.quantity) * fallbackPrice;
                        }
                        else {
                            hasAllPrices = false;
                        }
                    }
                    dailyInvested += Number(h.totalInvested);
                }
                if (hasAllPrices) {
                    performanceDates.push(date);
                    performanceValues.push(Math.round(dailyValue * 100) / 100);
                    investedValues.push(Math.round(dailyInvested * 100) / 100);
                }
            }
            if (performanceDates.length === 0) {
                this.logger.warn('No historical data available, generating minimal chart from current prices');
                const today = new Date().toISOString().split('T')[0];
                let currentValue = 0;
                let currentInvested = 0;
                for (const h of holdings) {
                    const price = Number(h.asset.currentPrice ?? 0);
                    currentValue += Number(h.quantity) * price;
                    currentInvested += Number(h.totalInvested);
                }
                if (currentValue > 0) {
                    const startDate = new Date();
                    startDate.setDate(startDate.getDate() - Math.min(days, 30));
                    performanceDates.push(startDate.toISOString().split('T')[0], today);
                    performanceValues.push(Math.round(currentInvested * 100) / 100, Math.round(currentValue * 100) / 100);
                    investedValues.push(Math.round(currentInvested * 100) / 100, Math.round(currentInvested * 100) / 100);
                }
            }
        }
        let benchmarkValues;
        let benchmarkName;
        if (dto.benchmark) {
            const benchSeries = await this.twelveData.getTimeSeries(dto.benchmark, days);
            if (benchSeries.length > 0) {
                benchmarkName = dto.benchmark;
                const basePrice = benchSeries[benchSeries.length - 1].close;
                benchmarkValues = benchSeries
                    .reverse()
                    .map((p) => Math.round(((p.close / basePrice) * 100 - 100) * 100) / 100);
            }
        }
        const typeMap = new Map();
        let totalValue = 0;
        for (const h of holdings) {
            const value = Number(h.quantity) * Number(h.asset.currentPrice ?? 0);
            totalValue += value;
            typeMap.set(h.asset.type, (typeMap.get(h.asset.type) || 0) + value);
        }
        const allocation = Array.from(typeMap.entries()).map(([assetType, value]) => ({
            assetType: assetType,
            value,
            percentage: totalValue > 0 ? (value / totalValue) * 100 : 0,
        }));
        const holdingPnl = holdings.map((h) => {
            const currentPrice = Number(h.asset.currentPrice ?? 0);
            const avgCost = Number(h.averageCostBasis);
            const pnlPercent = avgCost > 0 ? ((currentPrice - avgCost) / avgCost) * 100 : 0;
            return { symbol: h.asset.symbol, pnlPercent };
        });
        holdingPnl.sort((a, b) => b.pnlPercent - a.pnlPercent);
        return {
            performance: {
                dates: performanceDates,
                values: performanceValues,
                investedValues,
                benchmarkValues,
                benchmarkName,
            },
            allocation,
            topGainers: holdingPnl.filter((h) => h.pnlPercent > 0).slice(0, 5),
            topLosers: holdingPnl.filter((h) => h.pnlPercent < 0).slice(-5).reverse(),
        };
    }
    async refreshPrices(accountId) {
        const holdings = await this.prisma.portfolioHolding.findMany({
            where: { accountId, isDeleted: false },
            include: { asset: true },
        });
        if (holdings.length === 0)
            return { success: true };
        const usExchanges = new Set(['NYSE', 'NASDAQ', 'AMEX', 'OTC']);
        for (const holding of holdings) {
            if (holding.asset.priceCurrency === 'USD' &&
                holding.asset.exchange &&
                !usExchanges.has(holding.asset.exchange)) {
                try {
                    const results = await this.twelveData.searchAssets(holding.asset.symbol);
                    const match = results.find((r) => r.symbol === holding.asset.symbol && r.exchange === holding.asset.exchange);
                    if (match && match.currency !== 'USD') {
                        await this.prisma.asset.update({
                            where: { id: holding.asset.id },
                            data: { priceCurrency: match.currency },
                        });
                        holding.asset.priceCurrency = match.currency;
                    }
                }
                catch {
                }
            }
        }
        const symbols = holdings.map((h) => h.asset.exchange ? `${h.asset.symbol}:${h.asset.exchange}` : h.asset.symbol);
        const prices = await this.twelveData.getBatchPrices(symbols);
        const now = new Date();
        const priceUpdates = holdings
            .map((holding) => {
            const symbolKey = holding.asset.exchange
                ? `${holding.asset.symbol}:${holding.asset.exchange}`
                : holding.asset.symbol;
            const price = prices.get(symbolKey);
            return price !== undefined ? { id: holding.asset.id, price } : null;
        })
            .filter((u) => u !== null);
        if (priceUpdates.length > 0) {
            await this.prisma.$transaction(priceUpdates.map(({ id, price }) => this.prisma.asset.update({
                where: { id },
                data: { currentPrice: price, lastPriceUpdate: now },
            })));
        }
        return { success: true };
    }
    async getAssetPriceHistory(accountId, holdingId, days = 30) {
        const holding = await this.prisma.portfolioHolding.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id: holdingId }, { clientId: holdingId }],
            },
            include: { asset: true },
        });
        if (!holding) {
            throw new common_1.NotFoundException('Holding not found');
        }
        const symbol = holding.asset.exchange
            ? `${holding.asset.symbol}:${holding.asset.exchange}`
            : holding.asset.symbol;
        const seriesData = await this.twelveData.getTimeSeries(symbol, days);
        for (const point of seriesData) {
            try {
                await this.prisma.assetPriceHistory.upsert({
                    where: {
                        assetId_date: {
                            assetId: holding.asset.id,
                            date: new Date(point.date),
                        },
                    },
                    update: { closePrice: point.close },
                    create: {
                        assetId: holding.asset.id,
                        date: new Date(point.date),
                        closePrice: point.close,
                        openPrice: point.open,
                        highPrice: point.high,
                        lowPrice: point.low,
                        volume: point.volume || null,
                    },
                });
            }
            catch {
            }
        }
        if (seriesData.length === 0) {
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - days);
            const cached = await this.prisma.assetPriceHistory.findMany({
                where: {
                    assetId: holding.asset.id,
                    date: { gte: startDate },
                },
                orderBy: { date: 'asc' },
            });
            return {
                dates: cached.map((p) => p.date.toISOString().split('T')[0]),
                prices: cached.map((p) => Number(p.closePrice)),
            };
        }
        const sorted = [...seriesData].sort((a, b) => a.date.localeCompare(b.date));
        return {
            dates: sorted.map((p) => p.date),
            prices: sorted.map((p) => p.close),
        };
    }
    async findOrCreateAsset(symbol, name, type, exchange, currency) {
        const existing = await this.prisma.asset.findFirst({
            where: { symbol, exchange: exchange || null },
        });
        if (existing) {
            if (currency && existing.priceCurrency === 'USD' && currency !== 'USD') {
                await this.prisma.asset.update({
                    where: { id: existing.id },
                    data: { priceCurrency: currency },
                });
                return { ...existing, priceCurrency: currency };
            }
            return existing;
        }
        const price = await this.twelveData.getCurrentPrice(symbol, exchange);
        return this.prisma.asset.create({
            data: {
                symbol,
                name,
                type,
                exchange: exchange || null,
                priceCurrency: currency || 'USD',
                currentPrice: price,
                lastPriceUpdate: price ? new Date() : null,
            },
        });
    }
    async recalculateHolding(holdingId) {
        const transactions = await this.prisma.investmentTransaction.findMany({
            where: { holdingId, isDeleted: false },
            orderBy: { date: 'asc' },
        });
        let quantity = 0;
        let totalInvested = 0;
        for (const tx of transactions) {
            const qty = Number(tx.quantity);
            const price = Number(tx.pricePerUnit);
            const fee = Number(tx.fee);
            if (tx.type === 'buy') {
                totalInvested += qty * price + fee;
                quantity += qty;
            }
            else {
                const avgCost = quantity > 0 ? totalInvested / quantity : 0;
                totalInvested -= qty * avgCost;
                quantity -= qty;
            }
        }
        const averageCostBasis = quantity > 0 ? totalInvested / quantity : 0;
        await this.prisma.portfolioHolding.update({
            where: { id: holdingId },
            data: {
                quantity: Math.max(0, quantity),
                averageCostBasis: Math.max(0, averageCostBasis),
                totalInvested: Math.max(0, totalInvested),
                syncVersion: { increment: 1 },
            },
        });
    }
};
exports.InvestmentsService = InvestmentsService;
exports.InvestmentsService = InvestmentsService = InvestmentsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        twelve_data_service_1.TwelveDataService])
], InvestmentsService);
//# sourceMappingURL=investments.service.js.map