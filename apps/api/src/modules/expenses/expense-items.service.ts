import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { CreateExpenseItemDto, UpdateExpenseItemDto } from './dto';
import { invalidateExpenseChatCache } from './expense-cache.util';
import { resolveExpenseCategoryId } from './expense-category-resolver.util';
import { rebuildCategorySplits } from './expense-category-splits.util';
import { resolveExpenseRow } from './expense-row.util';
import { touchExpenses } from './expense-touch.util';

/** Line-item CRUD, with the amount, discount and category-split follow-ups a line edit causes. */
@Injectable()
export class ExpenseItemsService {
  private readonly logger = new Logger(ExpenseItemsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * ABA-886: a hand-edited receipt line may carry the expense's new total. Writes it
   * (skipping a budget-mirror row, whose amount follows its group, as `update()` does)
   * and returns the total the split must be rebuilt against.
   */
  private async applyItemEditAmount(
    tx: PrismaClient,
    row: { id: string; amount: unknown; source: string | null },
    expenseAmount: number | undefined,
  ): Promise<{ total: number; changed: boolean }> {
    const current = Number(row.amount);
    if (expenseAmount === undefined || row.source === 'group' || expenseAmount === current) {
      return { total: current, changed: false };
    }
    await tx.expense.update({
      where: { id: row.id },
      select: { id: true },
      data: { amount: expenseAmount, syncVersion: { increment: 1 } },
    });
    return { total: expenseAmount, changed: true };
  }

  /**
   * A line's own discount is part of the receipt discount (ABA-986:
   * Σ lineDiscount ≤ discountAmount). A hand-set line discount first MOVES money
   * the receipt discount already holds onto the line — the usual case, a scan that
   * left a "Rabat" on the basket — and only the part above it is new money off,
   * which raises the receipt discount (the app lowers the total by the same
   * excess). It is never LOWERED: the receipt discount is read from the receipt's
   * footer, and a deleted line — a misread, or the delete-then-add of
   * re-extracting the items — does not change what the footer says. An encrypted
   * row's discount is not readable here and is left alone.
   */
  private async applyItemDiscountChange(tx: PrismaClient, expensePk: string): Promise<boolean> {
    const expense = await tx.expense.findUnique({
      where: { id: expensePk },
      select: { discountAmount: true, encryptedPayload: true },
    });
    if (!expense || expense.encryptedPayload) return false;
    const currentCents = Math.round(Number(expense.discountAmount ?? 0) * 100);
    const lines: Array<{ lineDiscount: unknown }> = await tx.expenseItem.findMany({
      where: { expenseId: expensePk, isDeleted: false },
      select: { lineDiscount: true },
    });
    const linesCents = lines.reduce((sum, l) => sum + Math.max(0, Math.round(Number(l.lineDiscount ?? 0) * 100)), 0);
    if (linesCents <= currentCents) return false;
    const nextCents = linesCents;
    await tx.expense.update({
      where: { id: expensePk },
      select: { id: true },
      data: { discountAmount: nextCents > 0 ? nextCents / 100 : null, syncVersion: { increment: 1 } },
    });
    return true;
  }

  /** The amount moved with a line: same follow-ups as an amount edit through `ExpensesService.update()`. */
  private afterItemAmountChange(accountId: string, changed: boolean): void {
    if (!changed) return;
    invalidateExpenseChatCache(this.cacheService, accountId).catch(logFireAndForget(this.logger, 'ExpenseItemsService.invalidateChatCache'));
  }

  async getItems(accountId: string, expenseId: string) {
    const { id: expensePk } = await resolveExpenseRow(this.prisma, accountId, expenseId);
    return this.prisma.expenseItem.findMany({
      where: { expenseId: expensePk, isDeleted: false },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async createItem(accountId: string, expenseId: string, dto: CreateExpenseItemDto) {
    const row = await resolveExpenseRow(this.prisma, accountId, expenseId);
    const expensePk = row.id;
    const categoryId = await resolveExpenseCategoryId(this.prisma, dto.categoryId, accountId);
    const { created, changed } = await this.prisma.$transaction(async (tx: PrismaClient) => {
      const created = await tx.expenseItem.create({
        data: {
          expenseId: expensePk,
          description: dto.description,
          canonicalName: dto.canonicalName ?? null,
          categoryId,
          quantity: dto.quantity ?? 1,
          unitPrice: dto.unitPrice ?? 0,
          totalPrice: dto.totalPrice,
          lineDiscount: dto.lineDiscount ?? 0,
          sortOrder: dto.sortOrder ?? 0,
        },
      });
      const { total, changed } = await this.applyItemEditAmount(tx, row, dto.expenseAmount);
      const discountChanged = dto.lineDiscount ? await this.applyItemDiscountChange(tx, expensePk) : false;
      // A new line moves Σitems, so it moves both the tolerance gate and the group
      // sums the split was derived from.
      await rebuildCategorySplits(tx, expensePk, total);
      return { created, changed: changed || discountChanged };
    });
    // Only a child row changed; bump the parent so change feeds re-deliver it (expense-touch.util.ts).
    await touchExpenses(this.prisma, accountId, { id: expensePk });
    this.afterItemAmountChange(accountId, changed);
    return created;
  }

  async updateItem(accountId: string, expenseId: string, itemId: string, dto: UpdateExpenseItemDto) {
    const row = await resolveExpenseRow(this.prisma, accountId, expenseId);
    const expensePk = row.id;
    const item = await this.prisma.expenseItem.findFirst({
      where: { id: itemId, expenseId: expensePk, isDeleted: false },
    });
    if (!item) throw new NotFoundException('Expense item not found');

    const { updated, changed } = await this.prisma.$transaction(async (tx: PrismaClient) => {
      const updated = await tx.expenseItem.update({
        where: { id: itemId },
        data: {
          description: dto.description,
          quantity: dto.quantity,
          unitPrice: dto.unitPrice,
          totalPrice: dto.totalPrice,
          lineDiscount: dto.lineDiscount,
          sortOrder: dto.sortOrder,
          syncVersion: { increment: 1 },
        },
      });
      const { total, changed } = await this.applyItemEditAmount(tx, row, dto.expenseAmount);
      const discountChanged =
        dto.lineDiscount === undefined ? false : await this.applyItemDiscountChange(tx, expensePk);
      // Editing a line price moves money out from under the split just as an
      // amount edit does — same rule, same re-derivation.
      await rebuildCategorySplits(tx, expensePk, total);
      return { updated, changed: changed || discountChanged };
    });
    await touchExpenses(this.prisma, accountId, { id: expensePk });
    this.afterItemAmountChange(accountId, changed);
    return updated;
  }

  async removeItem(accountId: string, expenseId: string, itemId: string, expenseAmount?: number) {
    const row = await resolveExpenseRow(this.prisma, accountId, expenseId);
    const expensePk = row.id;
    const item = await this.prisma.expenseItem.findFirst({
      where: { id: itemId, expenseId: expensePk, isDeleted: false },
    });
    if (!item) throw new NotFoundException('Expense item not found');

    const changed = await this.prisma.$transaction(async (tx: PrismaClient) => {
      await tx.expenseItem.update({
        where: { id: itemId },
        data: { isDeleted: true, syncVersion: { increment: 1 } },
      });
      const { total, changed } = await this.applyItemEditAmount(tx, row, expenseAmount);
      await rebuildCategorySplits(tx, expensePk, total);
      return changed;
    });
    await touchExpenses(this.prisma, accountId, { id: expensePk });
    this.afterItemAmountChange(accountId, changed);
    return { success: true };
  }
}
