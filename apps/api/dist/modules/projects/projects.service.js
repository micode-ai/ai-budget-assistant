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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProjectsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const embedding_service_1 = require("../ai/services/embedding.service");
const expense_touch_util_1 = require("../expenses/expense-touch.util");
const income_touch_util_1 = require("../incomes/income-touch.util");
let ProjectsService = class ProjectsService {
    constructor(prisma, embeddingService) {
        this.prisma = prisma;
        this.embeddingService = embeddingService;
    }
    async findAll(accountId, includeArchived) {
        const whereClause = {
            accountId,
            isDeleted: false,
        };
        if (includeArchived === false) {
            whereClause.isArchived = false;
        }
        return this.prisma.project.findMany({
            where: whereClause,
            include: {
                _count: {
                    select: {
                        projectExpenses: true,
                        projectIncomes: true,
                    },
                },
            },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }
    async resolveProjectPk(accountId, idOrClientId) {
        const p = await this.prisma.project.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
            select: { id: true },
        });
        return p?.id ?? null;
    }
    async resolveExpensePk(accountId, idOrClientId) {
        const e = await this.prisma.expense.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
            select: { id: true },
        });
        return e?.id ?? null;
    }
    async resolveIncomePk(accountId, idOrClientId) {
        const i = await this.prisma.income.findFirst({
            where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
            select: { id: true },
        });
        return i?.id ?? null;
    }
    async findOne(accountId, id) {
        const project = await this.prisma.project.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id }, { clientId: id }],
            },
            include: {
                projectExpenses: {
                    where: {
                        isDeleted: false,
                    },
                    include: {
                        expense: true,
                    },
                },
                projectIncomes: {
                    where: {
                        isDeleted: false,
                    },
                    include: {
                        income: true,
                    },
                },
            },
        });
        if (!project) {
            throw new common_1.NotFoundException('Project not found');
        }
        return project;
    }
    async create(accountId, userId, dto) {
        void userId;
        const data = {
            accountId,
            name: dto.name,
            description: dto.description,
            color: dto.color,
            icon: dto.icon,
            startDate: dto.startDate ? new Date(dto.startDate) : undefined,
            endDate: dto.endDate ? new Date(dto.endDate) : undefined,
            budget: dto.budget,
            currencyCode: dto.currencyCode,
        };
        const project = await this.prisma.project.upsert({
            where: {
                accountId_clientId: {
                    accountId,
                    clientId: dto.localId,
                },
            },
            create: {
                ...data,
                clientId: dto.localId,
            },
            update: data,
        });
        void this.embeddingService.embedAndStore('project', project.id, project.name);
        return project;
    }
    async update(accountId, id, dto) {
        const project = await this.prisma.project.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id }, { clientId: id }],
            },
        });
        if (!project) {
            throw new common_1.NotFoundException('Project not found');
        }
        const data = {};
        if (dto.name !== undefined)
            data.name = dto.name;
        if (dto.description !== undefined)
            data.description = dto.description;
        if (dto.color !== undefined)
            data.color = dto.color;
        if (dto.icon !== undefined)
            data.icon = dto.icon;
        if (dto.startDate !== undefined)
            data.startDate = new Date(dto.startDate);
        if (dto.endDate !== undefined)
            data.endDate = new Date(dto.endDate);
        if (dto.budget !== undefined)
            data.budget = dto.budget;
        if (dto.currencyCode !== undefined)
            data.currencyCode = dto.currencyCode;
        if (dto.isArchived !== undefined)
            data.isArchived = dto.isArchived;
        const updated = await this.prisma.project.update({
            where: { id: project.id },
            data,
        });
        if (dto.name && dto.name !== project.name) {
            void this.embeddingService.embedAndStore('project', updated.id, updated.name);
        }
        return updated;
    }
    async remove(accountId, id) {
        const project = await this.prisma.project.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id }, { clientId: id }],
            },
        });
        if (!project) {
            throw new common_1.NotFoundException('Project not found');
        }
        return this.prisma.project.update({
            where: { id: project.id },
            data: { isDeleted: true },
        });
    }
    async addExpense(accountId, projectId, expenseId) {
        const resolvedProjectId = await this.resolveProjectPk(accountId, projectId);
        if (!resolvedProjectId) {
            throw new common_1.NotFoundException('Project not found');
        }
        const resolvedExpenseId = await this.resolveExpensePk(accountId, expenseId);
        if (!resolvedExpenseId) {
            throw new common_1.NotFoundException('Expense not found');
        }
        const link = await this.prisma.projectExpense.upsert({
            where: {
                projectId_expenseId: {
                    projectId: resolvedProjectId,
                    expenseId: resolvedExpenseId,
                },
            },
            create: {
                projectId: resolvedProjectId,
                expenseId: resolvedExpenseId,
            },
            update: {
                isDeleted: false,
            },
        });
        await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: resolvedExpenseId });
        return link;
    }
    async removeExpense(accountId, projectId, expenseId) {
        const resolvedProjectId = await this.resolveProjectPk(accountId, projectId);
        if (!resolvedProjectId) {
            throw new common_1.NotFoundException('Project not found');
        }
        const resolvedExpenseId = await this.resolveExpensePk(accountId, expenseId);
        if (!resolvedExpenseId) {
            throw new common_1.NotFoundException('Project expense association not found');
        }
        const projectExpense = await this.prisma.projectExpense.findUnique({
            where: {
                projectId_expenseId: {
                    projectId: resolvedProjectId,
                    expenseId: resolvedExpenseId,
                },
            },
        });
        if (!projectExpense) {
            throw new common_1.NotFoundException('Project expense association not found');
        }
        const link = await this.prisma.projectExpense.update({
            where: {
                projectId_expenseId: {
                    projectId: resolvedProjectId,
                    expenseId: resolvedExpenseId,
                },
            },
            data: { isDeleted: true },
        });
        await (0, expense_touch_util_1.touchExpenses)(this.prisma, accountId, { id: resolvedExpenseId });
        return link;
    }
    async addIncome(accountId, projectId, incomeId) {
        const resolvedProjectId = await this.resolveProjectPk(accountId, projectId);
        if (!resolvedProjectId) {
            throw new common_1.NotFoundException('Project not found');
        }
        const resolvedIncomeId = await this.resolveIncomePk(accountId, incomeId);
        if (!resolvedIncomeId) {
            throw new common_1.NotFoundException('Income not found');
        }
        const link = await this.prisma.projectIncome.upsert({
            where: {
                projectId_incomeId: {
                    projectId: resolvedProjectId,
                    incomeId: resolvedIncomeId,
                },
            },
            create: {
                projectId: resolvedProjectId,
                incomeId: resolvedIncomeId,
            },
            update: {
                isDeleted: false,
            },
        });
        await (0, income_touch_util_1.touchIncomes)(this.prisma, accountId, { id: resolvedIncomeId });
        return link;
    }
    async removeIncome(accountId, projectId, incomeId) {
        const resolvedProjectId = await this.resolveProjectPk(accountId, projectId);
        if (!resolvedProjectId) {
            throw new common_1.NotFoundException('Project not found');
        }
        const resolvedIncomeId = await this.resolveIncomePk(accountId, incomeId);
        if (!resolvedIncomeId) {
            throw new common_1.NotFoundException('Project income association not found');
        }
        const projectIncome = await this.prisma.projectIncome.findUnique({
            where: {
                projectId_incomeId: {
                    projectId: resolvedProjectId,
                    incomeId: resolvedIncomeId,
                },
            },
        });
        if (!projectIncome) {
            throw new common_1.NotFoundException('Project income association not found');
        }
        const removed = await this.prisma.projectIncome.update({
            where: {
                projectId_incomeId: {
                    projectId: resolvedProjectId,
                    incomeId: resolvedIncomeId,
                },
            },
            data: { isDeleted: true },
        });
        await (0, income_touch_util_1.touchIncomes)(this.prisma, accountId, { id: resolvedIncomeId });
        return removed;
    }
    async getAnalytics(accountId, projectId) {
        const project = await this.prisma.project.findFirst({
            where: {
                accountId,
                isDeleted: false,
                OR: [{ id: projectId }, { clientId: projectId }],
            },
            include: {
                projectExpenses: {
                    where: {
                        isDeleted: false,
                    },
                    include: {
                        expense: {
                            include: {
                                category: true,
                            },
                        },
                    },
                },
                projectIncomes: {
                    where: {
                        isDeleted: false,
                    },
                    include: {
                        income: true,
                    },
                },
            },
        });
        if (!project) {
            throw new common_1.NotFoundException('Project not found');
        }
        const totalExpenses = project.projectExpenses.reduce((sum, pe) => sum + Number(pe.expense.amount), 0);
        const totalIncome = project.projectIncomes.reduce((sum, pi) => sum + Number(pi.income.amount), 0);
        const netAmount = totalIncome - totalExpenses;
        const expenseCount = project.projectExpenses.length;
        const incomeCount = project.projectIncomes.length;
        let budgetRemaining = null;
        if (project.budget !== null) {
            budgetRemaining = Number(project.budget) - totalExpenses;
        }
        const expensesByCategory = {};
        project.projectExpenses.forEach((pe) => {
            const categoryId = pe.expense.categoryId || 'uncategorized';
            const categoryName = pe.expense.category?.name || 'Uncategorized';
            if (!expensesByCategory[categoryId]) {
                expensesByCategory[categoryId] = {
                    categoryName,
                    amount: 0,
                    count: 0,
                };
            }
            expensesByCategory[categoryId].amount += Number(pe.expense.amount);
            expensesByCategory[categoryId].count += 1;
        });
        const timelineMap = {};
        project.projectExpenses.forEach((pe) => {
            const dateKey = pe.expense.date.toISOString().split('T')[0];
            if (!timelineMap[dateKey]) {
                timelineMap[dateKey] = { date: dateKey, expenses: 0, income: 0 };
            }
            timelineMap[dateKey].expenses += Number(pe.expense.amount);
        });
        project.projectIncomes.forEach((pi) => {
            const dateKey = pi.income.date.toISOString().split('T')[0];
            if (!timelineMap[dateKey]) {
                timelineMap[dateKey] = { date: dateKey, expenses: 0, income: 0 };
            }
            timelineMap[dateKey].income += Number(pi.income.amount);
        });
        const timeline = Object.values(timelineMap).sort((a, b) => a.date.localeCompare(b.date));
        return {
            totalExpenses,
            totalIncome,
            netAmount,
            expenseCount,
            incomeCount,
            budgetRemaining,
            expensesByCategory: Object.entries(expensesByCategory).map(([categoryId, data]) => ({
                categoryId,
                categoryName: data.categoryName,
                amount: data.amount,
                count: data.count,
            })),
            timeline,
        };
    }
};
exports.ProjectsService = ProjectsService;
exports.ProjectsService = ProjectsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        embedding_service_1.EmbeddingService])
], ProjectsService);
//# sourceMappingURL=projects.service.js.map