"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DigestChannelRegistry = exports.DigestUnavailableError = exports.DigestBlockedError = void 0;
const common_1 = require("@nestjs/common");
class DigestBlockedError extends Error {
}
exports.DigestBlockedError = DigestBlockedError;
class DigestUnavailableError extends Error {
}
exports.DigestUnavailableError = DigestUnavailableError;
let DigestChannelRegistry = class DigestChannelRegistry {
    constructor() {
        this.senders = new Map();
    }
    register(sender) {
        this.senders.set(sender.channel, sender);
    }
    get(channel) {
        return this.senders.get(channel);
    }
    channels() {
        return [...this.senders.keys()];
    }
};
exports.DigestChannelRegistry = DigestChannelRegistry;
exports.DigestChannelRegistry = DigestChannelRegistry = __decorate([
    (0, common_1.Injectable)()
], DigestChannelRegistry);
//# sourceMappingURL=digest-channel.registry.js.map