import { visibleExpenseWhere } from '../../common/privacy/privacy-context';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateTagDto, UpdateTagDto } from './dto';
import { EmbeddingService } from '../ai/services/embedding.service';
import { touchExpenses } from '../expenses/expense-touch.util';
import { touchIncomes } from '../incomes/income-touch.util';
import { withoutEmbedding } from '../../common/utils/strip-embedding';
import { changedFields, cipherColumns } from '../../common/utils/encrypted-payload';

@Injectable()
export class TagsService {
  constructor(
    private prisma: PrismaService,
    private embeddingService: EmbeddingService,
  ) {}

  async findAll(accountId: string) {
    const tags = await this.prisma.tag.findMany({
      where: {
        accountId,
        isDeleted: false,
      },
      include: {
        _count: {
          select: {
            expenseTags: { where: { isDeleted: false, expense: { isDeleted: false } } },
            incomeTags: { where: { isDeleted: false, income: { isDeleted: false } } },
          },
        },
      },
    });
    // Counted from the links: the stored counter misses deleted transactions and replaced tag sets.
    return tags
      .map(({ _count, ...tag }) => ({
        ...withoutEmbedding(tag),
        usageCount: _count.expenseTags + _count.incomeTags,
      }))
      .sort((a, b) => b.usageCount - a.usageCount);
  }

  async findOne(accountId: string, id: string) {
    // `id` may be the server PK or the mobile's local clientId (offline-first).
    const tag = await this.prisma.tag.findFirst({
      where: {
        accountId,
        isDeleted: false,
        OR: [{ id }, { clientId: id }],
      },
    });

    if (!tag) {
      throw new NotFoundException('Tag not found');
    }

    return tag;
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

  async create(accountId: string, userId: string, dto: CreateTagDto) {
    void userId;
    // Idempotent on the existing (accountId, name) unique — re-creating a tag
    // returns the existing one instead of throwing. Stores the mobile's local
    // id as clientId so later tag ops can resolve client-supplied ids back to
    // this server PK.
    const created = await this.prisma.tag.upsert({
      where: { accountId_name: { accountId, name: dto.name } },
      create: {
        accountId,
        name: dto.name,
        color: dto.color,
        icon: dto.icon,
        clientId: dto.clientId,
        usageCount: 0,
        encryptedPayload: dto.encryptedPayload,
        encryptionKeyVersion: dto.encryptionKeyVersion,
      },
      // Never overwrite an existing clientId: a second device creating the same
      // name would otherwise orphan the first device's references.
      update: {},
    });
    let result = created;
    // Deleted and made again under the same name: bring the row back for the new device id.
    if (created.isDeleted) {
      result = await this.prisma.tag.update({
        where: { id: created.id },
        data: { isDeleted: false, color: dto.color, icon: dto.icon, clientId: dto.clientId },
      });
    } else if (dto.clientId && created.clientId == null) {
      result = await this.prisma.tag.update({ where: { id: created.id }, data: { clientId: dto.clientId } });
    }
    void this.embeddingService.embedAndStore('tag', result.id, result.name);
    return result;
  }

  async update(accountId: string, id: string, dto: UpdateTagDto) {
    // `id` may be the mobile's local clientId — resolve to the server PK
    // before using it in a Prisma unique `where`.
    const existing = await this.findOne(accountId, id);

    const updated = await this.prisma.tag
      .update({
        where: { id: existing.id },
        data: {
          name: dto.name,
          color: dto.color,
          icon: dto.icon,
          ...cipherColumns(existing, dto, changedFields(existing, dto, ['name'])),
        },
      })
      .catch(async (e) => {
        if (e?.code !== 'P2002') throw e;
        // The unique covers soft-deleted rows too, so say which kind holds the name (as categories do).
        const holder = await this.prisma.tag.findFirst({ where: { accountId, name: dto.name } });
        throw new ConflictException({
          statusCode: 409,
          message: 'A tag with this name already exists',
          details: { name: dto.name, conflictIsDeleted: holder?.isDeleted ?? false },
        });
      });
    if (dto.name && dto.name !== existing.name) {
      void this.embeddingService.embedAndStore('tag', updated.id, updated.name);
    }
    return updated;
  }

  async remove(accountId: string, id: string) {
    // Verify ownership; `id` may be the mobile's local clientId, so resolve
    // to the server PK before using it in a Prisma unique `where`.
    const existing = await this.findOne(accountId, id);

    return this.prisma.tag.update({
      where: { id: existing.id },
      data: {
        isDeleted: true,
      },
    });
  }

  async addToExpense(accountId: string, tagId: string, expenseId: string) {
    // Resolve tag + expense to server PKs (ids may be mobile clientIds).
    const tag = await this.findOne(accountId, tagId);
    const expensePk = await this.resolveExpensePk(accountId, expenseId);
    if (!expensePk) {
      throw new NotFoundException('Expense not found');
    }

    const linkKey = { expenseId_tagId: { expenseId: expensePk, tagId: tag.id } };
    const previous = await this.prisma.expenseTag.findUnique({ where: linkKey });

    // Create ExpenseTag record (upsert to handle duplicates)
    await this.prisma.expenseTag.upsert({
      where: linkKey,
      update: {
        isDeleted: false,
      },
      create: {
        expenseId: expensePk,
        tagId: tag.id,
      },
    });
    // Only the link row changed; bump the parent so change feeds re-deliver it (expense-touch.util.ts).
    await touchExpenses(this.prisma, accountId, { id: expensePk });

    // A repeated add changes nothing, so it must not count twice
    if (!previous || previous.isDeleted) {
      await this.prisma.tag.update({
        where: { id: tag.id },
        data: {
          usageCount: {
            increment: 1,
          },
        },
      });
    }

    return { success: true };
  }

  async removeFromExpense(accountId: string, tagId: string, expenseId: string) {
    const tag = await this.findOne(accountId, tagId);
    const expensePk = await this.resolveExpensePk(accountId, expenseId);
    if (!expensePk) {
      throw new NotFoundException('Expense not found');
    }

    // Soft delete ExpenseTag record
    const expenseTag = await this.prisma.expenseTag.findUnique({
      where: { expenseId_tagId: { expenseId: expensePk, tagId: tag.id } },
    });

    if (expenseTag && !expenseTag.isDeleted) {
      await this.prisma.expenseTag.update({
        where: { expenseId_tagId: { expenseId: expensePk, tagId: tag.id } },
        data: {
          isDeleted: true,
        },
      });
      await touchExpenses(this.prisma, accountId, { id: expensePk });

      // Decrement usage count
      await this.prisma.tag.update({
        where: { id: tag.id },
        data: {
          usageCount: {
            decrement: 1,
          },
        },
      });
    }

    return { success: true };
  }

  async addToIncome(accountId: string, tagId: string, incomeId: string) {
    // Resolve tag + income to server PKs (ids may be mobile clientIds).
    const tag = await this.findOne(accountId, tagId);
    const incomePk = await this.resolveIncomePk(accountId, incomeId);
    if (!incomePk) {
      throw new NotFoundException('Income not found');
    }

    const linkKey = { incomeId_tagId: { incomeId: incomePk, tagId: tag.id } };
    const previous = await this.prisma.incomeTag.findUnique({ where: linkKey });

    // Create IncomeTag record (upsert to handle duplicates)
    await this.prisma.incomeTag.upsert({
      where: linkKey,
      update: {
        isDeleted: false,
      },
      create: {
        incomeId: incomePk,
        tagId: tag.id,
      },
    });

    await touchIncomes(this.prisma, accountId, { id: incomePk });

    // A repeated add changes nothing, so it must not count twice
    if (!previous || previous.isDeleted) {
      await this.prisma.tag.update({
        where: { id: tag.id },
        data: {
          usageCount: {
            increment: 1,
          },
        },
      });
    }

    return { success: true };
  }

  async removeFromIncome(accountId: string, tagId: string, incomeId: string) {
    // Resolve tag + income to server PKs (ids may be mobile clientIds).
    const tag = await this.findOne(accountId, tagId);
    const incomePk = await this.resolveIncomePk(accountId, incomeId);
    if (!incomePk) {
      throw new NotFoundException('Income not found');
    }

    // Soft delete IncomeTag record
    const incomeTag = await this.prisma.incomeTag.findUnique({
      where: { incomeId_tagId: { incomeId: incomePk, tagId: tag.id } },
    });

    if (incomeTag && !incomeTag.isDeleted) {
      await this.prisma.incomeTag.update({
        where: { incomeId_tagId: { incomeId: incomePk, tagId: tag.id } },
        data: {
          isDeleted: true,
        },
      });
      await touchIncomes(this.prisma, accountId, { id: incomePk });

      // Decrement usage count
      await this.prisma.tag.update({
        where: { id: tag.id },
        data: {
          usageCount: {
            decrement: 1,
          },
        },
      });
    }

    return { success: true };
  }

  async getTagsForExpense(expenseId: string) {
    const expenseTags = await this.prisma.expenseTag.findMany({
      where: {
        expenseId,
        isDeleted: false,
      },
      include: {
        tag: true,
      },
    });

    return expenseTags.map((et: typeof expenseTags[number]) => et.tag);
  }

  async getTagsForIncome(incomeId: string) {
    const incomeTags = await this.prisma.incomeTag.findMany({
      where: {
        incomeId,
        isDeleted: false,
      },
      include: {
        tag: true,
      },
    });

    return incomeTags.map((it: typeof incomeTags[number]) => it.tag);
  }
}
