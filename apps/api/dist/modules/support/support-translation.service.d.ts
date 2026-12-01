import { ConfigService } from '@nestjs/config';
import { UsageTrackingService } from '../subscriptions/usage-tracking.service';
export declare const SUPPORT_TRANSLATION_FEATURE = "support_translation";
export interface SupportTranslationResult {
    detectedLang: string;
    translation: string | null;
}
export declare class SupportTranslationService {
    private readonly configService;
    private readonly usageTracking;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, usageTracking: UsageTrackingService);
    translate(text: string, targetAppLocale: string, userId: string): Promise<SupportTranslationResult>;
}
