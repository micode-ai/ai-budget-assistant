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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var GeocodingService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GeocodingService = void 0;
exports.normalizeGeocodeQuery = normalizeGeocodeQuery;
exports.normalizeStreetForGeocode = normalizeStreetForGeocode;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
const cache_service_1 = require("../../../common/cache/cache.service");
const SEARCH_CACHE_TTL_S = 3600;
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
const USER_AGENT = 'ai-budget-assistant/1.0 (https://ai-budget.pl)';
const REQUEST_TIMEOUT_MS = 5000;
const MIN_REQUEST_GAP_MS = 1100;
function normalizeGeocodeQuery(address) {
    if (!address)
        return null;
    const q = address.replace(/\s+/g, ' ').trim().toLowerCase();
    return q.length >= 5 ? q : null;
}
function cleanPart(s) {
    if (!s)
        return null;
    const t = s.replace(/\s+/g, ' ').trim();
    return t.length > 0 ? t : null;
}
const STREET_PREFIX_RE = /^(?:ul|ulica|al|aleja|pl|plac|os|osiedle|вул|вулиця|ул|улица|пр|просп|проспект|пер|переулок|пров|провулок)\.?\s+/iu;
function normalizeStreetForGeocode(s) {
    const base = cleanPart(s);
    if (!base)
        return null;
    const stripped = base.replace(STREET_PREFIX_RE, '').trim();
    return stripped.length > 0 ? stripped : base;
}
function rankDistSq(a, o) {
    const cos = Math.cos((o.lat * Math.PI) / 180);
    const dLat = a.lat - o.lat;
    const dLng = (a.lng - o.lng) * cos;
    return dLat * dLat + dLng * dLng;
}
let GeocodingService = GeocodingService_1 = class GeocodingService {
    constructor(prisma, cache) {
        this.prisma = prisma;
        this.cache = cache;
        this.logger = new common_1.Logger(GeocodingService_1.name);
        this.lastRequestAt = 0;
        this.chain = Promise.resolve();
    }
    async search(query, origin) {
        const q = (query || '').replace(/\s+/g, ' ').trim();
        if (q.length < 3)
            return [];
        const hasOrigin = !!origin &&
            Number.isFinite(origin.lat) &&
            Number.isFinite(origin.lng) &&
            !(origin.lat === 0 && origin.lng === 0);
        const originKey = hasOrigin ? `@${origin.lat.toFixed(2)},${origin.lng.toFixed(2)}` : '';
        const key = `geo:search:${q.toLowerCase()}${originKey}`;
        try {
            if (this.cache) {
                const cached = await this.cache.get(key);
                if (cached)
                    return cached;
            }
            const limit = hasOrigin ? 8 : 5;
            let url = `${NOMINATIM_URL}?format=json&limit=${limit}&q=${encodeURIComponent(q)}`;
            if (hasOrigin) {
                const d = 0.7;
                url += `&viewbox=${origin.lng - d},${origin.lat + d},${origin.lng + d},${origin.lat - d}&bounded=0`;
            }
            let results = await this.throttled(() => this.fetchNominatimList(url, q));
            if (results === 'error')
                return [];
            if (hasOrigin && results.length > 1) {
                results = [...results].sort((a, b) => rankDistSq(a, origin) - rankDistSq(b, origin));
            }
            const top = results.slice(0, 5);
            if (this.cache)
                await this.cache.set(key, top, SEARCH_CACHE_TTL_S);
            return top;
        }
        catch (e) {
            this.logger.warn(`geocode search failed for "${q}": ${e}`);
            return [];
        }
    }
    async geocode(address) {
        const query = normalizeGeocodeQuery(address);
        if (!query)
            return null;
        const url = `${NOMINATIM_URL}?format=json&limit=1&q=${encodeURIComponent(query)}`;
        return this.resolve(query, url);
    }
    async geocodeStructured(parts) {
        const street = normalizeStreetForGeocode(parts.street);
        const city = cleanPart(parts.city);
        const postalCode = cleanPart(parts.postalCode);
        const country = cleanPart(parts.country);
        if (!city && !postalCode)
            return null;
        if (street) {
            const exact = await this.resolveStructured(street, city, postalCode, country);
            if (exact)
                return exact;
        }
        return this.resolveStructured(null, city, postalCode, country);
    }
    async reverseGeocode(lat, lng) {
        if (!Number.isFinite(lat) || !Number.isFinite(lng))
            return null;
        if (lat === 0 && lng === 0)
            return null;
        const cacheKey = `rev|${lat.toFixed(3)}|${lng.toFixed(3)}`;
        try {
            const cached = await this.prisma.geocodeCache.findUnique({
                where: { queryNormalized: cacheKey },
            });
            if (cached)
                return cached.displayName;
            const url = `${NOMINATIM_REVERSE_URL}?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`;
            const fetched = await this.throttled(() => this.fetchNominatimReverse(url, cacheKey));
            if (fetched === 'error')
                return null;
            await this.prisma.geocodeCache.upsert({
                where: { queryNormalized: cacheKey },
                create: { queryNormalized: cacheKey, lat, lng, displayName: fetched },
                update: {},
            });
            return fetched;
        }
        catch (e) {
            this.logger.warn(`reverseGeocode failed for "${cacheKey}": ${e}`);
            return null;
        }
    }
    resolveStructured(street, city, postalCode, country) {
        const params = new URLSearchParams({ format: 'json', limit: '1' });
        if (street)
            params.set('street', street);
        if (city)
            params.set('city', city);
        if (postalCode)
            params.set('postalcode', postalCode);
        if (country)
            params.set('country', country);
        const url = `${NOMINATIM_URL}?${params.toString()}`;
        const cacheKey = `struct|street=${(street ?? '').toLowerCase()}` +
            `|city=${(city ?? '').toLowerCase()}` +
            `|postalcode=${(postalCode ?? '').toLowerCase()}` +
            `|country=${(country ?? '').toLowerCase()}`;
        return this.resolve(cacheKey, url);
    }
    async resolve(cacheKey, url) {
        try {
            const cached = await this.prisma.geocodeCache.findUnique({
                where: { queryNormalized: cacheKey },
            });
            if (cached) {
                if (cached.lat == null || cached.lng == null)
                    return null;
                return { lat: Number(cached.lat), lng: Number(cached.lng), displayName: cached.displayName };
            }
            const fetched = await this.throttled(() => this.fetchNominatim(url, cacheKey));
            if (fetched === 'error')
                return null;
            await this.prisma.geocodeCache.upsert({
                where: { queryNormalized: cacheKey },
                create: {
                    queryNormalized: cacheKey,
                    lat: fetched?.lat ?? null,
                    lng: fetched?.lng ?? null,
                    displayName: fetched?.displayName ?? null,
                },
                update: {},
            });
            return fetched;
        }
        catch (e) {
            this.logger.warn(`geocode failed for "${cacheKey}": ${e}`);
            return null;
        }
    }
    throttled(fn) {
        const run = async () => {
            const wait = this.lastRequestAt + MIN_REQUEST_GAP_MS - Date.now();
            if (wait > 0)
                await new Promise((r) => setTimeout(r, wait));
            this.lastRequestAt = Date.now();
            return fn();
        };
        const p = this.chain.then(run, run);
        this.chain = p.then(() => undefined, () => undefined);
        return p;
    }
    async fetchNominatim(url, label) {
        try {
            const res = await fetch(url, {
                headers: { 'User-Agent': USER_AGENT },
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });
            if (!res.ok) {
                this.logger.warn(`Nominatim returned ${res.status} for "${label}"`);
                return 'error';
            }
            const body = (await res.json());
            if (!Array.isArray(body) || body.length === 0)
                return null;
            const lat = Number(body[0].lat);
            const lng = Number(body[0].lon);
            if (!Number.isFinite(lat) || !Number.isFinite(lng))
                return 'error';
            return { lat, lng, displayName: body[0].display_name ?? null };
        }
        catch (e) {
            this.logger.warn(`Nominatim request failed for "${label}": ${e}`);
            return 'error';
        }
    }
    async fetchNominatimReverse(url, label) {
        try {
            const res = await fetch(url, {
                headers: { 'User-Agent': USER_AGENT },
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });
            if (!res.ok) {
                this.logger.warn(`Nominatim reverse returned ${res.status} for "${label}"`);
                return 'error';
            }
            const body = (await res.json());
            if (body?.error)
                return null;
            const addr = body?.address;
            const city = addr?.city ?? addr?.town ?? addr?.village ?? addr?.municipality ?? addr?.county ?? null;
            return city ? city : null;
        }
        catch (e) {
            this.logger.warn(`Nominatim reverse request failed for "${label}": ${e}`);
            return 'error';
        }
    }
    async fetchNominatimList(url, label) {
        try {
            const res = await fetch(url, {
                headers: { 'User-Agent': USER_AGENT },
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });
            if (!res.ok) {
                this.logger.warn(`Nominatim returned ${res.status} for "${label}"`);
                return 'error';
            }
            const body = (await res.json());
            if (!Array.isArray(body))
                return 'error';
            const out = [];
            for (const r of body) {
                const lat = Number(r.lat);
                const lng = Number(r.lon);
                if (Number.isFinite(lat) && Number.isFinite(lng)) {
                    out.push({ lat, lng, name: r.display_name ?? '' });
                }
            }
            return out;
        }
        catch (e) {
            this.logger.warn(`Nominatim search failed for "${label}": ${e}`);
            return 'error';
        }
    }
};
exports.GeocodingService = GeocodingService;
exports.GeocodingService = GeocodingService = GeocodingService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, common_1.Optional)()),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], GeocodingService);
//# sourceMappingURL=geocoding.service.js.map