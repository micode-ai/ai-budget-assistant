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
var ReferralQualificationCron_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReferralQualificationCron = void 0;
const common_1 = require("@nestjs/common");
const schedule_1 = require("@nestjs/schedule");
const referrals_service_1 = require("./referrals.service");
let ReferralQualificationCron = ReferralQualificationCron_1 = class ReferralQualificationCron {
    constructor(referralsService) {
        this.referralsService = referralsService;
        this.logger = new common_1.Logger(ReferralQualificationCron_1.name);
    }
    async handleQualification() {
        this.logger.log('Starting referral qualification check...');
        try {
            await this.referralsService.qualifyPendingReferrals();
            this.logger.log('Referral qualification check completed');
        }
        catch (error) {
            this.logger.error(`Referral qualification failed: ${error}`);
        }
    }
};
exports.ReferralQualificationCron = ReferralQualificationCron;
__decorate([
    (0, schedule_1.Cron)('0 3 * * *'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], ReferralQualificationCron.prototype, "handleQualification", null);
exports.ReferralQualificationCron = ReferralQualificationCron = ReferralQualificationCron_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [referrals_service_1.ReferralsService])
], ReferralQualificationCron);
//# sourceMappingURL=referral-qualification.cron.js.map