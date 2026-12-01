import { ReferralsService } from './referrals.service';
export declare class ReferralQualificationCron {
    private readonly referralsService;
    private readonly logger;
    constructor(referralsService: ReferralsService);
    handleQualification(): Promise<void>;
}
