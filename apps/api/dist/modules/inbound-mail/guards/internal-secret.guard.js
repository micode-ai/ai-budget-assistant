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
var InternalSecretGuard_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.InternalSecretGuard = exports.DEFAULT_INTERNAL_CIDRS = exports.INBOUND_SECRET_HEADER = void 0;
exports.buildInternalBlockList = buildInternalBlockList;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto_1 = require("crypto");
const net_1 = require("net");
const inbound_mail_config_1 = require("../inbound-mail.config");
exports.INBOUND_SECRET_HEADER = 'x-inbound-secret';
exports.DEFAULT_INTERNAL_CIDRS = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'];
function buildInternalBlockList(raw) {
    const entries = (raw ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    const cidrs = entries.length > 0 ? entries : exports.DEFAULT_INTERNAL_CIDRS;
    const list = new net_1.BlockList();
    const invalid = [];
    let added = 0;
    for (const cidr of cidrs) {
        const [addr, prefixRaw] = cidr.split('/');
        const family = (0, net_1.isIP)(addr);
        const prefix = Number(prefixRaw);
        const max = family === 4 ? 32 : 128;
        if (!family || prefixRaw === undefined || !Number.isInteger(prefix) || prefix < 0 || prefix > max) {
            invalid.push(cidr);
            continue;
        }
        list.addSubnet(addr, prefix, family === 4 ? 'ipv4' : 'ipv6');
        added++;
    }
    if (added === 0) {
        for (const cidr of exports.DEFAULT_INTERNAL_CIDRS) {
            const [addr, prefix] = cidr.split('/');
            list.addSubnet(addr, Number(prefix), 'ipv4');
        }
    }
    return { list, invalid };
}
let InternalSecretGuard = InternalSecretGuard_1 = class InternalSecretGuard {
    constructor(config) {
        this.config = config;
        this.logger = new common_1.Logger(InternalSecretGuard_1.name);
        const built = buildInternalBlockList(this.config.get('INBOUND_MAIL_INTERNAL_CIDR'));
        this.allowed = built.list;
        this.invalidCidrs = built.invalid;
    }
    onModuleInit() {
        const secret = this.secret();
        if (secret.length < inbound_mail_config_1.INBOUND_SECRET_MIN_LENGTH && (secret.length > 0 || (0, inbound_mail_config_1.isInboundMailEnabled)(this.config))) {
            this.logger.warn(`INBOUND_MAIL_SHARED_SECRET is unset or shorter than ${inbound_mail_config_1.INBOUND_SECRET_MIN_LENGTH} characters: every internal inbound-mail request will be refused (401)`);
        }
        if (this.invalidCidrs.length > 0) {
            this.logger.warn(`Ignoring invalid INBOUND_MAIL_INTERNAL_CIDR entries: ${this.invalidCidrs.join(', ')}`);
        }
    }
    canActivate(context) {
        const req = context.switchToHttp().getRequest();
        if (req.headers['x-forwarded-for'] !== undefined || req.headers['x-real-ip'] !== undefined) {
            throw new common_1.ForbiddenException();
        }
        if (!this.peerAllowed(req.socket?.remoteAddress)) {
            throw new common_1.ForbiddenException();
        }
        const expected = this.secret();
        const provided = req.headers[exports.INBOUND_SECRET_HEADER];
        if (expected.length < inbound_mail_config_1.INBOUND_SECRET_MIN_LENGTH || typeof provided !== 'string' || provided.length === 0) {
            throw new common_1.UnauthorizedException();
        }
        const a = Buffer.from(provided, 'utf8');
        const b = Buffer.from(expected, 'utf8');
        if (a.length !== b.length || !(0, crypto_1.timingSafeEqual)(a, b)) {
            throw new common_1.UnauthorizedException();
        }
        return true;
    }
    secret() {
        return `${this.config.get('INBOUND_MAIL_SHARED_SECRET') ?? ''}`;
    }
    peerAllowed(remote) {
        if (!remote)
            return false;
        const addr = remote.startsWith('::ffff:') ? remote.slice(7) : remote;
        const family = (0, net_1.isIP)(addr);
        if (!family)
            return false;
        return this.allowed.check(addr, family === 4 ? 'ipv4' : 'ipv6');
    }
};
exports.InternalSecretGuard = InternalSecretGuard;
exports.InternalSecretGuard = InternalSecretGuard = InternalSecretGuard_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], InternalSecretGuard);
//# sourceMappingURL=internal-secret.guard.js.map