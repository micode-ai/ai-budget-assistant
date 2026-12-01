import { ConfigService } from '@nestjs/config';
export declare class WhisperService {
    private readonly configService;
    private readonly openai;
    constructor(configService: ConfigService);
    transcribe(audioBuffer: Buffer, language?: string, mimeType?: string): Promise<{
        text: string;
        language: string;
        duration: number;
    }>;
    private detectMimeType;
    private mimeToExt;
}
