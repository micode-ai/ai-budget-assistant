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
var TwelveDataService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TwelveDataService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const TWELVE_DATA_CONFIG = {
    baseUrl: 'https://api.twelvedata.com',
    maxRequestsPerDay: 800,
    priceCacheTtlSeconds: 300,
    historicalCacheTtlSeconds: 86400,
    batchPriceLimit: 8,
};
const YAHOO_EXCHANGE_SUFFIX = {
    'XETR': '.DE',
    'XDUS': '.DU',
    'Munich': '.MU',
    'XMUN': '.MU',
    'XHAM': '.HM',
    'LSE': '.L',
    'Euronext Paris': '.PA',
    'Euronext Amsterdam': '.AS',
    'Milan': '.MI',
    'SIX': '.SW',
    'TSX': '.TO',
    'ASX': '.AX',
    'NSE': '.NS',
    'BSE': '.BO',
};
const memoryCache = new Map();
let dailyRequestCount = 0;
let dailyResetDate = new Date().toDateString();
let TwelveDataService = TwelveDataService_1 = class TwelveDataService {
    constructor(configService) {
        this.configService = configService;
        this.logger = new common_1.Logger(TwelveDataService_1.name);
        this.baseUrl = TWELVE_DATA_CONFIG.baseUrl;
        this.apiKey = this.configService.get('TWELVE_DATA_API_KEY') || '';
        if (!this.apiKey) {
            this.logger.warn('TWELVE_DATA_API_KEY not configured. Investment price features will be unavailable.');
        }
    }
    async searchAssets(query) {
        if (!this.apiKey || !query.trim())
            return [];
        const cacheKey = `td:search:${query.toLowerCase()}`;
        const cached = this.getFromCache(cacheKey);
        if (cached)
            return cached;
        try {
            const url = `${this.baseUrl}/symbol_search?symbol=${encodeURIComponent(query)}&outputsize=20`;
            const response = await this.fetchApi(url);
            if (!response?.data)
                return [];
            const results = response.data.map((item) => ({
                symbol: item.symbol,
                name: item.instrument_name,
                type: this.mapInstrumentType(item.instrument_type),
                exchange: item.exchange,
                currency: item.currency,
            }));
            const sortedResults = this.sortAndMarkRecommended(results, query);
            this.setCache(cacheKey, sortedResults, TWELVE_DATA_CONFIG.priceCacheTtlSeconds);
            return sortedResults;
        }
        catch (error) {
            this.logger.error(`Failed to search assets: ${error}`);
            return [];
        }
    }
    async getCurrentPrice(symbol, exchange) {
        const symbolKey = exchange ? `${symbol}:${exchange}` : symbol;
        const cacheKey = `td:price:${symbolKey}`;
        const cached = this.getFromCache(cacheKey);
        if (cached !== null)
            return cached;
        if (this.apiKey) {
            try {
                const url = `${this.baseUrl}/price?symbol=${encodeURIComponent(symbolKey)}&apikey=${this.apiKey}`;
                const response = await this.fetchApi(url);
                if (response?.price) {
                    const price = parseFloat(response.price);
                    if (!isNaN(price) && price > 0) {
                        this.setCache(cacheKey, price, TWELVE_DATA_CONFIG.priceCacheTtlSeconds);
                        return price;
                    }
                }
            }
            catch (error) {
                this.logger.warn(`Twelve Data price failed for ${symbolKey}: ${error}`);
            }
        }
        const yahooPrice = await this.getYahooPrice(symbol, exchange);
        if (yahooPrice !== null) {
            this.setCache(cacheKey, yahooPrice, TWELVE_DATA_CONFIG.priceCacheTtlSeconds);
        }
        return yahooPrice;
    }
    async getBatchPrices(symbols) {
        const result = new Map();
        if (!this.apiKey || symbols.length === 0)
            return result;
        const uncached = [];
        for (const symbol of symbols) {
            const cached = this.getFromCache(`td:price:${symbol}`);
            if (cached !== null) {
                result.set(symbol, cached);
            }
            else {
                uncached.push(symbol);
            }
        }
        if (uncached.length === 0)
            return result;
        const batches = [];
        for (let i = 0; i < uncached.length; i += TWELVE_DATA_CONFIG.batchPriceLimit) {
            batches.push(uncached.slice(i, i + TWELVE_DATA_CONFIG.batchPriceLimit));
        }
        for (const batch of batches) {
            try {
                const symbolsCsv = batch.join(',');
                const url = `${this.baseUrl}/price?symbol=${encodeURIComponent(symbolsCsv)}&apikey=${this.apiKey}`;
                const response = await this.fetchApi(url);
                if (!response)
                    continue;
                if (batch.length === 1 && 'price' in response) {
                    const price = parseFloat(response.price);
                    if (!isNaN(price) && price > 0) {
                        result.set(batch[0], price);
                        this.setCache(`td:price:${batch[0]}`, price, TWELVE_DATA_CONFIG.priceCacheTtlSeconds);
                    }
                }
                else {
                    for (const symbol of batch) {
                        const data = response[symbol];
                        if (data?.price) {
                            const price = parseFloat(data.price);
                            if (!isNaN(price) && price > 0) {
                                result.set(symbol, price);
                                this.setCache(`td:price:${symbol}`, price, TWELVE_DATA_CONFIG.priceCacheTtlSeconds);
                            }
                        }
                    }
                }
            }
            catch (error) {
                this.logger.error(`Failed to get batch prices: ${error}`);
            }
        }
        const missing = symbols.filter((s) => !result.has(s));
        for (const symbolKey of missing) {
            const [sym, exch] = symbolKey.includes(':') ? symbolKey.split(':') : [symbolKey, undefined];
            const price = await this.getYahooPrice(sym, exch);
            if (price !== null) {
                result.set(symbolKey, price);
                this.setCache(`td:price:${symbolKey}`, price, TWELVE_DATA_CONFIG.priceCacheTtlSeconds);
            }
        }
        return result;
    }
    async getTimeSeries(symbol, days) {
        const cacheKey = `td:series:${symbol}:${days}`;
        const cached = this.getFromCache(cacheKey);
        if (cached)
            return cached;
        if (this.apiKey) {
            try {
                const url = `${this.baseUrl}/time_series?symbol=${encodeURIComponent(symbol)}&interval=1day&outputsize=${days}&apikey=${this.apiKey}`;
                const response = await this.fetchApi(url);
                if (response?.values && response.values.length > 0) {
                    const points = response.values.map((v) => ({
                        date: v.datetime,
                        open: parseFloat(v.open),
                        high: parseFloat(v.high),
                        low: parseFloat(v.low),
                        close: parseFloat(v.close),
                        volume: parseInt(v.volume) || 0,
                    }));
                    this.setCache(cacheKey, points, TWELVE_DATA_CONFIG.historicalCacheTtlSeconds);
                    return points;
                }
            }
            catch (error) {
                this.logger.warn(`Twelve Data time series failed for ${symbol}: ${error}`);
            }
        }
        const [sym, exch] = symbol.includes(':') ? symbol.split(':') : [symbol, undefined];
        const yahooPoints = await this.getYahooTimeSeries(sym, exch, days);
        if (yahooPoints.length > 0) {
            this.setCache(cacheKey, yahooPoints, TWELVE_DATA_CONFIG.historicalCacheTtlSeconds);
        }
        return yahooPoints;
    }
    toYahooSymbol(symbol, exchange) {
        if (!exchange)
            return symbol;
        const suffix = YAHOO_EXCHANGE_SUFFIX[exchange];
        return suffix ? `${symbol}${suffix}` : symbol;
    }
    async getYahooPrice(symbol, exchange) {
        const yahooSymbol = this.toYahooSymbol(symbol, exchange);
        try {
            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=1d&interval=1d`;
            const response = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0' },
            });
            if (!response.ok)
                return null;
            const data = await response.json();
            const price = data?.chart?.result?.[0]?.meta?.regularMarketPrice;
            if (typeof price === 'number' && price > 0) {
                this.logger.log(`Yahoo Finance price for ${yahooSymbol}: ${price}`);
                return price;
            }
            return null;
        }
        catch (error) {
            this.logger.warn(`Yahoo Finance price failed for ${yahooSymbol}: ${error}`);
            return null;
        }
    }
    async getYahooTimeSeries(symbol, exchange, days = 30) {
        const yahooSymbol = this.toYahooSymbol(symbol, exchange);
        const rangeMap = { '7': '5d', '30': '1mo', '90': '3mo', '365': '1y', '1825': '5y' };
        const range = rangeMap[String(days)] || (days <= 7 ? '5d' : days <= 30 ? '1mo' : days <= 90 ? '3mo' : days <= 365 ? '1y' : '5y');
        try {
            const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?range=${range}&interval=1d`;
            const response = await fetch(url, {
                headers: { 'User-Agent': 'Mozilla/5.0' },
            });
            if (!response.ok)
                return [];
            const data = await response.json();
            const result = data?.chart?.result?.[0];
            if (!result?.timestamp || !result?.indicators?.quote?.[0])
                return [];
            const timestamps = result.timestamp;
            const quote = result.indicators.quote[0];
            const points = [];
            for (let i = 0; i < timestamps.length; i++) {
                const close = quote.close?.[i];
                if (close == null)
                    continue;
                points.push({
                    date: new Date(timestamps[i] * 1000).toISOString().split('T')[0],
                    open: quote.open?.[i] ?? close,
                    high: quote.high?.[i] ?? close,
                    low: quote.low?.[i] ?? close,
                    close,
                    volume: quote.volume?.[i] ?? 0,
                });
            }
            if (points.length > 0) {
                this.logger.log(`Yahoo Finance history for ${yahooSymbol}: ${points.length} points`);
            }
            return points;
        }
        catch (error) {
            this.logger.warn(`Yahoo Finance history failed for ${yahooSymbol}: ${error}`);
            return [];
        }
    }
    async fetchApi(url) {
        if (!this.checkRateLimit()) {
            this.logger.warn('Twelve Data daily rate limit reached');
            return null;
        }
        const response = await fetch(url.includes('apikey=') ? url : `${url}&apikey=${this.apiKey}`);
        this.incrementDailyCounter();
        if (!response.ok) {
            this.logger.error(`Twelve Data API error: ${response.status} ${response.statusText}`);
            return null;
        }
        return response.json();
    }
    mapInstrumentType(type) {
        const lower = type.toLowerCase();
        if (lower.includes('crypto') || lower === 'digital currency')
            return 'crypto';
        if (lower.includes('etf'))
            return 'etf';
        if (lower.includes('bond'))
            return 'bond';
        if (lower.includes('commodity'))
            return 'commodity';
        return 'stock';
    }
    sortAndMarkRecommended(results, query) {
        if (results.length === 0)
            return results;
        const queryUpper = query.toUpperCase().trim();
        const cryptoExchangePriority = {
            'Coinbase': 1,
            'Binance': 2,
            'Kraken': 3,
            'Gemini': 4,
            'Bitstamp': 5,
        };
        const stockExchangePriority = {
            'NYSE': 1,
            'NASDAQ': 2,
            'AMEX': 3,
            'LSE': 4,
            'XETRA': 5,
        };
        const scored = results.map((item) => {
            let score = 100;
            if (item.symbol.toUpperCase() === queryUpper) {
                score -= 50;
            }
            else if (item.symbol.toUpperCase().startsWith(queryUpper)) {
                score -= 30;
            }
            if (item.currency === 'USD') {
                score -= 20;
            }
            if (item.type === 'crypto') {
                const exchangePriority = cryptoExchangePriority[item.exchange];
                if (exchangePriority) {
                    score -= (6 - exchangePriority) * 3;
                }
            }
            else {
                const exchangePriority = stockExchangePriority[item.exchange];
                if (exchangePriority) {
                    score -= (6 - exchangePriority) * 3;
                }
            }
            return { item, score };
        });
        scored.sort((a, b) => a.score - b.score);
        const sorted = scored.map(({ item }, index) => ({
            ...item,
            isRecommended: index === 0,
        }));
        return sorted;
    }
    getFromCache(key) {
        const entry = memoryCache.get(key);
        if (!entry)
            return null;
        if (Date.now() > entry.expiresAt) {
            memoryCache.delete(key);
            return null;
        }
        return entry.data;
    }
    setCache(key, data, ttlSeconds) {
        memoryCache.set(key, {
            data,
            expiresAt: Date.now() + ttlSeconds * 1000,
        });
    }
    checkRateLimit() {
        const today = new Date().toDateString();
        if (today !== dailyResetDate) {
            dailyRequestCount = 0;
            dailyResetDate = today;
        }
        return dailyRequestCount < TWELVE_DATA_CONFIG.maxRequestsPerDay;
    }
    incrementDailyCounter() {
        dailyRequestCount++;
    }
};
exports.TwelveDataService = TwelveDataService;
exports.TwelveDataService = TwelveDataService = TwelveDataService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], TwelveDataService);
//# sourceMappingURL=twelve-data.service.js.map