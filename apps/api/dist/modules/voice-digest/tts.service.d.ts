import { ConfigService } from '@nestjs/config';
export type OpenAISpeechLike = {
    audio: {
        speech: {
            create(args: any): Promise<{
                arrayBuffer(): Promise<ArrayBuffer>;
            }>;
        };
    };
};
export declare class TtsService {
    private readonly logger;
    private readonly openai;
    constructor(config: ConfigService, openai?: OpenAISpeechLike | null);
    synthesize(text: string, _lang: string): Promise<Buffer | null>;
}
