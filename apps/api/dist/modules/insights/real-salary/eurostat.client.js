"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EurostatClient = exports.EUROSTAT_URL = void 0;
exports.parseJsonStat = parseJsonStat;
const common_1 = require("@nestjs/common");
const coicop_1 = require("./coicop");
exports.EUROSTAT_URL = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/';
function positions(index) {
    if (!index)
        return null;
    const m = new Map();
    if (Array.isArray(index))
        index.forEach((code, i) => m.set(i, code));
    else
        for (const [code, i] of Object.entries(index))
            m.set(i, code);
    return m;
}
function parseJsonStat(body) {
    const b = body;
    if (!b || !Array.isArray(b.id) || !Array.isArray(b.size) || !b.value || !b.dimension)
        return [];
    const dims = b.id;
    const need = ['coicop18', 'geo', 'time'];
    if (!need.every((d) => dims.includes(d)))
        return [];
    const maps = dims.map((d) => positions(b.dimension[d]?.category?.index));
    if (maps.some((m) => m === null))
        return [];
    const rows = [];
    for (const [flatKey, raw] of Object.entries(b.value)) {
        if (typeof raw !== 'number' || !Number.isFinite(raw))
            continue;
        let rest = Number(flatKey);
        const coord = new Array(dims.length);
        for (let i = dims.length - 1; i >= 0; i--) {
            const size = b.size[i];
            coord[i] = maps[i].get(rest % size) ?? '';
            rest = Math.floor(rest / size);
        }
        const division = coord[dims.indexOf('coicop18')];
        const country = coord[dims.indexOf('geo')];
        const month = coord[dims.indexOf('time')];
        if (!(0, coicop_1.isDivision)(division) || !(0, coicop_1.isEurostatCountry)(country) || !/^\d{4}-\d{2}$/.test(month))
            continue;
        rows.push({ country, division, month, annualRatePct: raw });
    }
    const order = (d) => coicop_1.DIVISIONS.indexOf(d);
    return rows.sort((a, c) => a.country.localeCompare(c.country) || order(a.division) - order(c.division) || a.month.localeCompare(c.month));
}
let EurostatClient = class EurostatClient {
    async fetchLatest(fetchImpl = fetch) {
        const params = new URLSearchParams({ format: 'JSON', lang: 'EN', unit: 'RCH_A', lastTimePeriod: '1' });
        for (const d of coicop_1.DIVISIONS)
            params.append('coicop18', d);
        const res = await fetchImpl(`${exports.EUROSTAT_URL}prc_hicp_minr?${params.toString()}`);
        if (!res.ok)
            throw new Error(`Eurostat HTTP ${res.status}`);
        return parseJsonStat(await res.json());
    }
};
exports.EurostatClient = EurostatClient;
exports.EurostatClient = EurostatClient = __decorate([
    (0, common_1.Injectable)()
], EurostatClient);
//# sourceMappingURL=eurostat.client.js.map