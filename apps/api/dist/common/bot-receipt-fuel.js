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
var BotReceiptFuelService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BotReceiptFuelService = exports.awaitingFuelOdometerKey = exports.fuelOfferKey = exports.MAX_ODOMETER_KM = exports.AWAITING_FUEL_ODOMETER_TTL_SEC = exports.FUEL_OFFER_TTL_SEC = void 0;
exports.pickFuelVehicle = pickFuelVehicle;
exports.parseOdometer = parseOdometer;
exports.fuelOfferParams = fuelOfferParams;
exports.buildFuelOfferText = buildFuelOfferText;
exports.buildFuelOfferButton = buildFuelOfferButton;
exports.buildFuelSavedText = buildFuelSavedText;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const prisma_service_1 = require("../database/prisma.service");
const cache_service_1 = require("./cache/cache.service");
const vehicles_service_1 = require("../modules/vehicles/vehicles.service");
exports.FUEL_OFFER_TTL_SEC = 1800;
exports.AWAITING_FUEL_ODOMETER_TTL_SEC = 600;
exports.MAX_ODOMETER_KM = 9_999_999;
const fuelOfferKey = (prefix, offerId) => `${prefix}:fuel_offer:${offerId}`;
exports.fuelOfferKey = fuelOfferKey;
const awaitingFuelOdometerKey = (prefix, userKey) => `${prefix}:awaiting_fuel_odo:${userKey}`;
exports.awaitingFuelOdometerKey = awaitingFuelOdometerKey;
function pickFuelVehicle(vehicles, lastUsedVehicleId, fuel) {
    if (vehicles.length === 0)
        return null;
    if (vehicles.length === 1)
        return vehicles[0];
    const remembered = lastUsedVehicleId ? vehicles.find((v) => v.id === lastUsedVehicleId) : undefined;
    if (remembered)
        return remembered;
    const sameType = vehicles.filter((v) => v.fuelType === fuel.fuelType);
    return sameType.length === 1 ? sameType[0] : null;
}
function parseOdometer(text) {
    const cleaned = text
        .trim()
        .replace(/\s*(km|км)\.?$/i, '')
        .trim()
        .replace(/\s/g, ' ');
    if (!/^\d{1,3}([ .,]\d{3})*$|^\d+$/.test(cleaned))
        return null;
    const n = Number(cleaned.replace(/\D/g, ''));
    if (!Number.isSafeInteger(n) || n <= 0 || n > exports.MAX_ODOMETER_KM)
        return null;
    return n;
}
const identity = (s) => s;
const shortName = (name) => (name.length > 30 ? `${name.slice(0, 29)}…` : name);
function fuelOfferParams(offer, escape = identity) {
    return {
        vehicle: escape(shortName(offer.vehicleName)),
        litres: String(offer.litres),
        price: `${offer.pricePerLitre.toFixed(2)} ${offer.currencyCode}`,
    };
}
function buildFuelOfferText(offer, translate, lang, escape = identity) {
    return translate('fuelLogOffer', lang, fuelOfferParams(offer, escape));
}
function buildFuelOfferButton(offer, translate, lang, short = false) {
    return short ? translate('fuelLogButtonShort', lang) : translate('fuelLogButton', lang, fuelOfferParams(offer));
}
function buildFuelSavedText(offer, odometerKm, translate, lang, escape = identity) {
    return translate('fuelLogSaved', lang, { ...fuelOfferParams(offer, escape), odometer: String(odometerKm) });
}
let BotReceiptFuelService = BotReceiptFuelService_1 = class BotReceiptFuelService {
    constructor(vehicles, prisma, cache) {
        this.vehicles = vehicles;
        this.prisma = prisma;
        this.cache = cache;
        this.logger = new common_1.Logger(BotReceiptFuelService_1.name);
    }
    async createOffer(prefix, params) {
        const { fuel } = params;
        if (!fuel)
            return null;
        try {
            const [vehicles, lastUsed] = await Promise.all([
                this.vehicles.findAll(params.accountId),
                this.vehicles.lastFuelVehicleId(params.accountId),
            ]);
            const vehicle = pickFuelVehicle(vehicles, lastUsed, fuel);
            if (!vehicle)
                return null;
            const offer = {
                userId: params.userId,
                accountId: params.accountId,
                expenseId: params.expenseId,
                vehicleId: vehicle.id,
                vehicleName: vehicle.name,
                litres: fuel.litres,
                pricePerLitre: fuel.pricePerLitre,
                fuelType: fuel.fuelType,
                currencyCode: params.currencyCode,
            };
            const offerId = (0, crypto_1.randomUUID)().slice(0, 8);
            await this.cache.set((0, exports.fuelOfferKey)(prefix, offerId), offer, exports.FUEL_OFFER_TTL_SEC);
            return { offerId, offer };
        }
        catch (e) {
            this.logger.warn(`fuel-log offer failed: ${e}`);
            return null;
        }
    }
    async arm(prefix, userKey, offerId, userId, otherModeKeys) {
        const offer = await this.cache.get((0, exports.fuelOfferKey)(prefix, offerId));
        if (!offer)
            return { status: 'expired' };
        if (offer.userId !== userId)
            return { status: 'not_owner' };
        if (!(await this.canWrite(offer.accountId, offer.userId)))
            return { status: 'viewer' };
        if (otherModeKeys.length)
            await this.cache.del(...otherModeKeys);
        await this.cache.set((0, exports.awaitingFuelOdometerKey)(prefix, userKey), offerId, exports.AWAITING_FUEL_ODOMETER_TTL_SEC);
        return { status: 'armed', offer };
    }
    async skip(prefix, userKey, offerId, userId) {
        const offer = await this.cache.get((0, exports.fuelOfferKey)(prefix, offerId));
        if (offer && offer.userId !== userId)
            return false;
        await this.cache.del((0, exports.fuelOfferKey)(prefix, offerId));
        const modeKey = (0, exports.awaitingFuelOdometerKey)(prefix, userKey);
        if ((await this.cache.get(modeKey)) === offerId)
            await this.cache.del(modeKey);
        return true;
    }
    async consumeOdometer(prefix, userKey, text) {
        const modeKey = (0, exports.awaitingFuelOdometerKey)(prefix, userKey);
        const offerId = await this.cache.get(modeKey);
        if (!offerId)
            return { status: 'idle' };
        const offer = await this.cache.get((0, exports.fuelOfferKey)(prefix, offerId));
        if (!offer) {
            await this.cache.del(modeKey);
            return { status: 'idle' };
        }
        if (!/\d/.test(text)) {
            await this.cache.del(modeKey);
            return { status: 'idle' };
        }
        const odometerKm = parseOdometer(text);
        if (odometerKm === null)
            return { status: 'invalid' };
        await this.cache.del(modeKey, (0, exports.fuelOfferKey)(prefix, offerId));
        if (!(await this.canWrite(offer.accountId, offer.userId)))
            return { status: 'viewer' };
        try {
            await this.vehicles.upsertFuelLog(offer.accountId, offer.vehicleId, offer.expenseId, {
                liters: offer.litres,
                odometerKm,
                isFullTank: true,
            });
            return { status: 'saved', offer, odometerKm };
        }
        catch (e) {
            this.logger.warn(`bot fuel log write failed: ${e}`);
            return { status: 'failed' };
        }
    }
    async canWrite(accountId, userId) {
        const member = await this.prisma.accountMember.findFirst({
            where: { accountId, userId },
            select: { role: true },
        });
        return !!member && member.role !== 'viewer';
    }
};
exports.BotReceiptFuelService = BotReceiptFuelService;
exports.BotReceiptFuelService = BotReceiptFuelService = BotReceiptFuelService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [vehicles_service_1.VehiclesService,
        prisma_service_1.PrismaService,
        cache_service_1.CacheService])
], BotReceiptFuelService);
//# sourceMappingURL=bot-receipt-fuel.js.map