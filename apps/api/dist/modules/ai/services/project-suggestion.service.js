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
var ProjectSuggestionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProjectSuggestionService = void 0;
exports.resolveProjectIndex = resolveProjectIndex;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const openai_1 = require("openai");
const prisma_service_1 = require("../../../database/prisma.service");
const model_resolver_1 = require("./model-resolver");
const sanitize_1 = require("../utils/sanitize");
const embedding_service_1 = require("./embedding.service");
const log_cache_usage_1 = require("../utils/log-cache-usage");
const PROJECT_MATCH_FORMAT = {
    type: 'json_schema',
    json_schema: {
        name: 'project_match',
        strict: true,
        schema: {
            type: 'object',
            additionalProperties: false,
            required: ['projectIndex', 'confidence'],
            properties: {
                projectIndex: { type: ['integer', 'null'] },
                confidence: { type: 'number' },
            },
        },
    },
};
function resolveProjectIndex(raw, count) {
    if (typeof raw !== 'number' || !Number.isInteger(raw))
        return null;
    if (raw < 0 || raw >= count)
        return null;
    return raw;
}
let ProjectSuggestionService = ProjectSuggestionService_1 = class ProjectSuggestionService {
    constructor(configService, prisma, embeddingService) {
        this.configService = configService;
        this.prisma = prisma;
        this.embeddingService = embeddingService;
        this.logger = new common_1.Logger(ProjectSuggestionService_1.name);
        this.openai = new openai_1.default({
            apiKey: this.configService.get('OPENAI_API_KEY'),
        });
    }
    async suggestProject(accountId, expense, userId) {
        if (!expense.description)
            return null;
        const activeProjects = await this.prisma.project.findMany({
            where: {
                accountId,
                isDeleted: false,
                isArchived: false,
            },
            include: {
                projectExpenses: {
                    where: { isDeleted: false },
                    include: { expense: { select: { description: true } } },
                    take: 10,
                    orderBy: { createdAt: 'desc' },
                },
            },
        });
        if (activeProjects.length === 0)
            return null;
        const expenseDate = new Date(expense.date);
        for (const project of activeProjects) {
            if (project.startDate && project.endDate) {
                if (expenseDate >= project.startDate && expenseDate <= project.endDate) {
                    const isRelated = await this.isExpenseRelatedToProject(expense.description, project.name, project.projectExpenses.map((pe) => pe.expense.description || ''));
                    if (isRelated) {
                        return { projectId: project.id, projectName: project.name, confidence: 0.8 };
                    }
                }
            }
        }
        try {
            const embeddingMatch = await this.embeddingService.matchProject(accountId, expense.description);
            if (embeddingMatch) {
                return {
                    projectId: embeddingMatch.projectId,
                    projectName: embeddingMatch.projectName,
                    confidence: embeddingMatch.similarity,
                };
            }
        }
        catch {
        }
        const projectDescriptions = activeProjects.map((p) => ({
            id: p.id,
            name: p.name,
            description: p.description,
            recentExpenses: p.projectExpenses.map((pe) => pe.expense.description).filter(Boolean).slice(0, 5),
        }));
        void userId;
        const aiModel = (0, model_resolver_1.resolveCheapModel)();
        try {
            const safeExpenseDesc = (0, sanitize_1.sanitizeForPrompt)(expense.description, 200);
            const safeLoc = expense.locationName ? (0, sanitize_1.sanitizeForPrompt)(expense.locationName, 100) : null;
            const safeProjectData = projectDescriptions.map((p) => ({
                name: (0, sanitize_1.sanitizeForPrompt)(p.name, 100),
                description: p.description ? (0, sanitize_1.sanitizeForPrompt)(p.description, 200) : null,
                recentExpenses: p.recentExpenses
                    .map((d) => d ? (0, sanitize_1.sanitizeForPrompt)(d, 80) : '')
                    .filter(Boolean)
                    .slice(0, 5),
            }));
            const prompt = `Given this expense: "${safeExpenseDesc}"${safeLoc ? ` at "${safeLoc}"` : ''}

Active projects (numbered from 0):
${safeProjectData.map((p, i) => `${i}: ${JSON.stringify(p)}`).join('\n')}

Does this expense belong to any of these projects? Answer with "projectIndex" (the integer number of the project, or null if none) and "confidence" (0.0-1.0).
Only suggest if confidence >= 0.6.`;
            const response = await this.openai.chat.completions.create({
                model: aiModel,
                messages: [{ role: 'user', content: prompt }],
                response_format: PROJECT_MATCH_FORMAT,
                max_tokens: 100,
            });
            (0, log_cache_usage_1.logCacheUsage)(this.logger, 'project-suggestion', response.usage);
            const result = JSON.parse(response.choices[0]?.message?.content || '{}');
            const idx = resolveProjectIndex(result.projectIndex, activeProjects.length);
            if (idx !== null && typeof result.confidence === 'number' && result.confidence >= 0.6) {
                return {
                    projectId: activeProjects[idx].id,
                    projectName: activeProjects[idx].name,
                    confidence: result.confidence,
                };
            }
        }
        catch {
        }
        return null;
    }
    async isExpenseRelatedToProject(expenseDescription, projectName, existingDescriptions) {
        const desc = expenseDescription.toLowerCase();
        const projName = projectName.toLowerCase();
        const projWords = projName.split(/\s+/).filter(w => w.length > 2);
        if (projWords.some(word => desc.includes(word)))
            return true;
        for (const existing of existingDescriptions) {
            const existingWords = existing.toLowerCase().split(/\s+/).filter(w => w.length > 2);
            const descWords = desc.split(/\s+/).filter(w => w.length > 2);
            const overlap = descWords.filter(w => existingWords.includes(w));
            if (overlap.length >= 2)
                return true;
        }
        return false;
    }
};
exports.ProjectSuggestionService = ProjectSuggestionService;
exports.ProjectSuggestionService = ProjectSuggestionService = ProjectSuggestionService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService,
        prisma_service_1.PrismaService,
        embedding_service_1.EmbeddingService])
], ProjectSuggestionService);
//# sourceMappingURL=project-suggestion.service.js.map