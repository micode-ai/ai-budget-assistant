import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import { EmbeddingService } from './embedding.service';
export declare class TagSuggestionService {
    private readonly configService;
    private readonly prisma;
    private readonly embeddingService;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService, embeddingService: EmbeddingService);
    suggestTags(accountId: string, description: string, merchant?: string, userId?: string): Promise<{
        tags: Array<{
            name: string;
            confidence: number;
            source: 'history' | 'embedding' | 'ai';
            existingTagId?: string;
        }>;
    }>;
    private suggestFromEmbedding;
    private suggestFromHistory;
    private suggestWithAI;
}
