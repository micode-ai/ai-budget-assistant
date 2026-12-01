import { ConfigService } from '@nestjs/config';
import { type InferredMapping, type ExtractedRow } from './statement-ai.validator';
export declare const INFERENCE_TIMEOUT_MS = 20000;
export declare const EXTRACTION_TIMEOUT_MS = 30000;
export declare class StatementAiService {
    private readonly configService;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService);
    isEnabled(): boolean;
    inferMapping(headers: string[], sampleRows: string[][]): Promise<InferredMapping | null>;
    extractRows(pageTexts: string[]): Promise<ExtractedRow[]>;
    private complete;
    private describeError;
}
