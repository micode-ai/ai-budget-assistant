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
var EmbeddingService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmbeddingService = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const cosine_1 = require("../utils/cosine");
const EMBED_MODEL = 'text-embedding-3-small';
const DEFAULT_THRESHOLD = 0.72;
const MAX_INPUT_LEN = 1000;
let EmbeddingService = EmbeddingService_1 = class EmbeddingService {
    constructor(configService, prisma) {
        this.configService = configService;
        this.prisma = prisma;
        this.logger = new common_1.Logger(EmbeddingService_1.name);
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    async embed(text) {
        const response = await this.openai.embeddings.create({
            model: EMBED_MODEL,
            input: text.trim().slice(0, MAX_INPUT_LEN),
        });
        return response.data[0].embedding;
    }
    async embedBatch(texts) {
        if (texts.length === 0)
            return [];
        const response = await this.openai.embeddings.create({
            model: EMBED_MODEL,
            input: texts.map((t) => t.trim().slice(0, MAX_INPUT_LEN)),
        });
        return response.data.map((d) => d.embedding);
    }
    async matchCategory(accountId, text, threshold = DEFAULT_THRESHOLD) {
        const queryVec = await this.embed(text);
        const categories = await this.prisma.category.findMany({
            where: { OR: [{ isSystem: true }, { accountId }], type: 'expense', isDeleted: false },
            select: { id: true, name: true, embedding: true },
        });
        const candidates = categories
            .filter((c) => Array.isArray(c.embedding) && c.embedding.length > 0)
            .map((c) => ({ id: c.id, vector: c.embedding, meta: c.name }));
        const match = (0, cosine_1.bestMatch)(queryVec, candidates, threshold);
        if (!match)
            return null;
        return { categoryId: match.id, categoryName: match.meta, similarity: match.similarity };
    }
    async matchTag(accountId, text, threshold = DEFAULT_THRESHOLD) {
        const queryVec = await this.embed(text);
        const tags = await this.prisma.tag.findMany({
            where: { accountId, isDeleted: false },
            select: { id: true, name: true, embedding: true },
        });
        const candidates = tags
            .filter((t) => Array.isArray(t.embedding) && t.embedding.length > 0)
            .map((t) => ({ id: t.id, vector: t.embedding, meta: t.name }));
        const match = (0, cosine_1.bestMatch)(queryVec, candidates, threshold);
        if (!match)
            return null;
        return { tagId: match.id, tagName: match.meta, similarity: match.similarity };
    }
    async matchProject(accountId, text, threshold = DEFAULT_THRESHOLD) {
        const queryVec = await this.embed(text);
        const projects = await this.prisma.project.findMany({
            where: { accountId, isDeleted: false, isArchived: false },
            select: { id: true, name: true, embedding: true },
        });
        const candidates = projects
            .filter((p) => Array.isArray(p.embedding) && p.embedding.length > 0)
            .map((p) => ({ id: p.id, vector: p.embedding, meta: p.name }));
        const match = (0, cosine_1.bestMatch)(queryVec, candidates, threshold);
        if (!match)
            return null;
        return { projectId: match.id, projectName: match.meta, similarity: match.similarity };
    }
    async embedAndStore(table, id, text) {
        try {
            const vector = await this.embed(text);
            if (table === 'category') {
                await this.prisma.category.update({ where: { id }, data: { embedding: vector } });
            }
            else if (table === 'tag') {
                await this.prisma.tag.update({ where: { id }, data: { embedding: vector } });
            }
            else {
                await this.prisma.project.update({ where: { id }, data: { embedding: vector } });
            }
        }
        catch (err) {
            this.logger.warn(`embed ${table}:${id} failed: ${err.message}`);
        }
    }
};
exports.EmbeddingService = EmbeddingService;
exports.EmbeddingService = EmbeddingService = EmbeddingService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService])
], EmbeddingService);
//# sourceMappingURL=embedding.service.js.map