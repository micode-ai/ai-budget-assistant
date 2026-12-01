import { ConfigService } from '@nestjs/config';
import type { DigestFacts } from './digest-facts.util';
export type OpenAIChatLike = {
    chat: {
        completions: {
            create(args: any): Promise<any>;
        };
    };
};
export declare class VoiceDigestNarratorService {
    private readonly logger;
    private readonly openai;
    constructor(config: ConfigService, openai?: OpenAIChatLike | null);
    narrate(facts: DigestFacts, lang: string): Promise<{
        text: string;
        usedModel: boolean;
    }>;
}
