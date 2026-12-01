import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import { EmbeddingService } from './embedding.service';
export declare function resolveProjectIndex(raw: unknown, count: number): number | null;
export declare class ProjectSuggestionService {
    private readonly configService;
    private readonly prisma;
    private readonly embeddingService;
    private readonly logger;
    private readonly openai;
    constructor(configService: ConfigService, prisma: PrismaService, embeddingService: EmbeddingService);
    suggestProject(accountId: string, expense: {
        description: string | null;
        date: string;
        locationName?: string;
    }, userId?: string): Promise<{
        projectId?: string;
        projectName?: string;
        confidence: number;
    } | null>;
    private isExpenseRelatedToProject;
}
