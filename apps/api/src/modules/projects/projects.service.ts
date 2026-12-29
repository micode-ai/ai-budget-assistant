import { visibleExpenseWhere } from '../../common/privacy/privacy-context';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateProjectDto, UpdateProjectDto } from './dto';
import { EmbeddingService } from '../ai/services/embedding.service';
import { touchExpenses } from '../expenses/expense-touch.util';
import { touchIncomes } from '../incomes/income-touch.util';
import { EXPENSE_NO_BLOB } from '../../common/utils/expense-select';
import { changedFields, cipherColumns } from '../../common/utils/encrypted-payload';
import { withoutEmbedding } from '../../common/utils/strip-embedding';
import { EXCLUDE_SPLIT_RECEIVABLE } from '../../common/utils/expense-filters';
import { createFxConverter } from '../../common/utils/fx';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';

/** Mirrors `ENCRYPTION_FIELDS.project` in shared-utils (no runtime import from the API). */
const PROJECT_ENCRYPTED = ['name', 'description', 'budget'] as const;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddingService: EmbeddingService,
    private readonly exchangeRateService?: ExchangeRateService,
  ) {}

  async findAll(accountId: string, includeArchived?: boolean) {
    const whereClause: any = {
      accountId,
      isDeleted: false,
    };

    if (includeArchived === false) {
      whereClause.isArchived = false;
    }

    const projects = await this.prisma.project.findMany({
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
    return projects.map(withoutEmbedding);
  }

  /** `@@unique([accountId, name])` covers soft-deleted projects too, hence `conflictIsDeleted` (as for categories). */
  private async nameConflict(accountId: string, name: string | undefined) {
    const holder = await this.prisma.project.findFirst({ where: { accountId, name } });
    return new ConflictException({
      statusCode: 409,
      message: 'A project with this name already exists',
      details: { name, conflictIsDeleted: holder?.isDeleted ?? false },
    });
  }

  /** Resolve a project by server PK or mobile clientId; null if not found. */
  private async resolveProjectPk(accountId: string, idOrClientId: string): Promise<string | null> {
    const p = await this.prisma.project.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
      select: { id: true },
    });
    return p?.id ?? null;
  }

  /** Resolve an expense by server PK or mobile clientId; null if not found. */
  private async resolveExpensePk(accountId: string, idOrClientId: string): Promise<string | null> {
    const e = await this.prisma.expense.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }], ...visibleExpenseWhere() },
      select: { id: true },
    });
    return e?.id ?? null;
  }

  /** Resolve an income by server PK or mobile clientId; null if not found. */
  private async resolveIncomePk(accountId: string, idOrClientId: string): Promise<string | null> {
    const i = await this.prisma.income.findFirst({
      where: { accountId, isDeleted: false, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] },
      select: { id: true },
    });
    return i?.id ?? null;
  }

  async findOne(accountId: string, id: string) {
    // `id` may be the server PK or the mobile's local clientId (offline-first).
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
            expense: { select: EXPENSE_NO_BLOB },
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
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  async create(accountId: string, userId: string, dto: CreateProjectDto) {
    void userId;
    const data: any = {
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

    // A resend of the same `localId` lands in the update branch, over a row that may hold ciphertext.
    const byLocalId = { accountId_clientId: { accountId, clientId: dto.localId } };
    const existing = await this.prisma.project.findUnique({ where: byLocalId });

    const project = await this.prisma.project.upsert({
      where: byLocalId,
      create: {
        ...data,
        clientId: dto.localId,
        encryptedPayload: dto.encryptedPayload,
        encryptionKeyVersion: dto.encryptionKeyVersion,
      },
      update: {
        ...data,
        ...cipherColumns(existing ?? {}, dto, changedFields(existing ?? {}, dto, PROJECT_ENCRYPTED)),
      },
    }).catch(async (e) => {
      if (e?.code !== 'P2002') throw e;
      // Two concurrent creates of one `localId`: the other one won, and its row is the answer.
      const raced = existing ? null : await this.prisma.project.findUnique({ where: byLocalId });
      if (raced) return raced;
      throw await this.nameConflict(accountId, dto.name);
    });
    void this.embeddingService.embedAndStore('project', project.id, project.name);
    return project;
  }

  async update(accountId: string, id: string, dto: UpdateProjectDto) {
    // `id` may be the mobile's local clientId — resolve to the server PK
    // before using it in a Prisma unique `where`.
    const project = await this.prisma.project.findFirst({
      where: {
        accountId,
        isDeleted: false,
        OR: [{ id }, { clientId: id }],
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const data: any = {};

    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.color !== undefined) data.color = dto.color;
    if (dto.icon !== undefined) data.icon = dto.icon;
    if (dto.startDate !== undefined)
      data.startDate = new Date(dto.startDate);
    if (dto.endDate !== undefined) data.endDate = new Date(dto.endDate);
    if (dto.budget !== undefined) data.budget = dto.budget;
    if (dto.currencyCode !== undefined) data.currencyCode = dto.currencyCode;
    if (dto.isArchived !== undefined) data.isArchived = dto.isArchived;

    Object.assign(data, cipherColumns(project, dto, changedFields(project, dto, PROJECT_ENCRYPTED)));

    const updated = await this.prisma.project.update({
      where: { id: project.id },
      data,
    }).catch(async (e) => {
      if (e?.code !== 'P2002') throw e;
      throw await this.nameConflict(accountId, dto.name);
    });
    if (dto.name && dto.name !== project.name) {
      void this.embeddingService.embedAndStore('project', updated.id, updated.name);
    }
    return updated;
  }

  async remove(accountId: string, id: string) {
    // `id` may be the mobile's local clientId — resolve to the server PK
    // before using it in a Prisma unique `where`.
    const project = await this.prisma.project.findFirst({
      where: {
        accountId,
        isDeleted: false,
        OR: [{ id }, { clientId: id }],
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    return this.prisma.project.update({
      where: { id: project.id },
      data: { isDeleted: true },
    });
  }

  async addExpense(accountId: string, projectId: string, expenseId: string) {
    // Resolve project + expense to server PKs (ids may be mobile clientIds).
    const resolvedProjectId = await this.resolveProjectPk(accountId, projectId);
    if (!resolvedProjectId) {
      throw new NotFoundException('Project not found');
    }

    const resolvedExpenseId = await this.resolveExpensePk(accountId, expenseId);
    if (!resolvedExpenseId) {
      throw new NotFoundException('Expense not found');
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
    // Only the link row changed; bump the parent so change feeds re-deliver it (expense-touch.util.ts).
    await touchExpenses(this.prisma, accountId, { id: resolvedExpenseId });
    return link;
  }

  async removeExpense(
    accountId: string,
    projectId: string,
    expenseId: string,
  ) {
    // Resolve project + expense to server PKs (ids may be mobile clientIds).
    const resolvedProjectId = await this.resolveProjectPk(accountId, projectId);
    if (!resolvedProjectId) {
      throw new NotFoundException('Project not found');
    }

    const resolvedExpenseId = await this.resolveExpensePk(accountId, expenseId);
    if (!resolvedExpenseId) {
      throw new NotFoundException('Project expense association not found');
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
      throw new NotFoundException('Project expense association not found');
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
    await touchExpenses(this.prisma, accountId, { id: resolvedExpenseId });
    return link;
  }

  async addIncome(accountId: string, projectId: string, incomeId: string) {
    // Resolve project + income to server PKs (ids may be mobile clientIds).
    const resolvedProjectId = await this.resolveProjectPk(accountId, projectId);
    if (!resolvedProjectId) {
      throw new NotFoundException('Project not found');
    }

    const resolvedIncomeId = await this.resolveIncomePk(accountId, incomeId);
    if (!resolvedIncomeId) {
      throw new NotFoundException('Income not found');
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
    await touchIncomes(this.prisma, accountId, { id: resolvedIncomeId });
    return link;
  }

  async removeIncome(accountId: string, projectId: string, incomeId: string) {
    // Resolve project + income to server PKs (ids may be mobile clientIds).
    const resolvedProjectId = await this.resolveProjectPk(accountId, projectId);
    if (!resolvedProjectId) {
      throw new NotFoundException('Project not found');
    }

    const resolvedIncomeId = await this.resolveIncomePk(accountId, incomeId);
    if (!resolvedIncomeId) {
      throw new NotFoundException('Project income association not found');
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
      throw new NotFoundException('Project income association not found');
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
    await touchIncomes(this.prisma, accountId, { id: resolvedIncomeId });
    return removed;
  }

  /**
   * Totals are in the project's own currency, the one its budget is set in, or in the caller's
   * display currency when the project has none.
   */
  async getAnalytics(accountId: string, projectId: string, displayCurrency = 'USD') {
    // `projectId` may be the mobile's local clientId.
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
            expense: { isDeleted: false, isPlanned: false, ...EXCLUDE_SPLIT_RECEIVABLE },
          },
          include: {
            expense: {
              select: {
                ...EXPENSE_NO_BLOB,
                category: true,
              },
            },
          },
        },
        projectIncomes: {
          where: {
            isDeleted: false,
            income: { isDeleted: false, ...EXCLUDE_SPLIT_RECEIVABLE },
          },
          include: {
            income: true,
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const currencyCode = project.currencyCode || displayCurrency;
    const fx = await createFxConverter(this.exchangeRateService, currencyCode, [
      ...project.projectExpenses.map((pe) => pe.expense.currencyCode),
      ...project.projectIncomes.map((pi) => pi.income.currencyCode),
    ]);
    const expenses = project.projectExpenses.flatMap(({ expense }) => {
      const amount = fx.toBase(expense.amount, expense.currencyCode);
      return amount === null ? [] : [{ ...expense, amount }];
    });
    const incomes = project.projectIncomes.flatMap(({ income }) => {
      const amount = fx.toBase(income.amount, income.currencyCode);
      return amount === null ? [] : [{ date: income.date, amount }];
    });

    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const totalIncome = incomes.reduce((sum, i) => sum + i.amount, 0);

    const netAmount = totalIncome - totalExpenses;
    const expenseCount = project.projectExpenses.length;
    const incomeCount = project.projectIncomes.length;

    // Calculate budget remaining if budget exists
    let budgetRemaining: number | null = null;
    if (project.budget !== null) {
      budgetRemaining = Number(project.budget) - totalExpenses;
    }

    // Group expenses by category
    const expensesByCategory: Record<
      string,
      { categoryName: string; amount: number; count: number }
    > = {};

    expenses.forEach((expense) => {
      const categoryId = expense.categoryId || 'uncategorized';
      const categoryName = expense.category?.name || 'Uncategorized';

      if (!expensesByCategory[categoryId]) {
        expensesByCategory[categoryId] = {
          categoryName,
          amount: 0,
          count: 0,
        };
      }

      expensesByCategory[categoryId].amount += expense.amount;
      expensesByCategory[categoryId].count += 1;
    });

    // Create timeline (group by date)
    const timelineMap: Record<
      string,
      { date: string; expenses: number; income: number }
    > = {};

    expenses.forEach((expense) => {
      const dateKey = expense.date.toISOString().split('T')[0];
      if (!timelineMap[dateKey]) {
        timelineMap[dateKey] = { date: dateKey, expenses: 0, income: 0 };
      }
      timelineMap[dateKey].expenses += expense.amount;
    });

    incomes.forEach((income) => {
      const dateKey = income.date.toISOString().split('T')[0];
      if (!timelineMap[dateKey]) {
        timelineMap[dateKey] = { date: dateKey, expenses: 0, income: 0 };
      }
      timelineMap[dateKey].income += income.amount;
    });

    const timeline = Object.values(timelineMap).sort((a, b) =>
      a.date.localeCompare(b.date),
    );

    return {
      currencyCode,
      fxApproximate: fx.approximate,
      totalExpenses,
      totalIncome,
      netAmount,
      expenseCount,
      incomeCount,
      budgetRemaining,
      expensesByCategory: Object.entries(expensesByCategory).map(
        ([categoryId, data]) => ({
          categoryId,
          categoryName: data.categoryName,
          amount: data.amount,
          count: data.count,
        }),
      ),
      timeline,
    };
  }
}
