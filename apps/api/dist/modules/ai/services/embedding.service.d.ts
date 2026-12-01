import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
interface CategoryMatch {
    categoryId: string;
    categoryName: string;
    similarity: number;
}
interface TagMatch {
    tagId: string;
    tagName: string;
    similarity: number;
}
interface ProjectMatch {
    projectId: string;
    projectName: string;
    similarity: number;
}
export declare class EmbeddingService {
    private readonly configService;
    private readonly prisma;
    private readonly openai;
    private readonly logger;
    constructor(configService: ConfigService, prisma: PrismaService);
    embed(text: string): Promise<number[]>;
    embedBatch(texts: string[]): Promise<number[][]>;
    matchCategory(accountId: string, text: string, threshold?: number): Promise<CategoryMatch | null>;
    matchTag(accountId: string, text: string, threshold?: number): Promise<TagMatch | null>;
    matchProject(accountId: string, text: string, threshold?: number): Promise<ProjectMatch | null>;
    embedAndStore(table: 'category' | 'tag' | 'project', id: string, text: string): Promise<void>;
}
export {};
