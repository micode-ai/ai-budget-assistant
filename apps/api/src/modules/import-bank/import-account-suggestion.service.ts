import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import { Injectable, Logger } from '@nestjs/common';
import type { BankImportPreviewResponse, ImportRow, ImportTargetAccount } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { runExternalRefLookup } from '../../common/privacy/privacy-context';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
import { ImportBankDedupService } from './import-bank-dedup.service';
import { OWN_CATEGORY_SOURCES } from './import-bank-category.util';
import { buildHistoryIndex, payeeKey, suggestAccount, suggestCategory, type HistoryRow } from './import-account-suggestion.util';

/** Everyday accounts. A trip or an investment account is never offered as another destination. */
const DESTINATION_TYPES = new Set(['personal', 'business', 'shared']);
const HISTORY_MONTHS = 12;
const MAX_HISTORY_ROWS = 20_000;

/**
 * Suggests, for every previewed row, which of the user's accounts it belongs to and the category
 * there, from what the user recorded before (ABA-1039). Suggestions only: the client commits each
 * account's rows through the ordinary commit with that account's id, so its guards, dedup and
 * merchant rules apply unchanged. docs/contracts/import-account-suggestion.md
 */
@Injectable()
export class ImportAccountSuggestionService {
  private readonly logger = new Logger(ImportAccountSuggestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly dedup: ImportBankDedupService,
    private readonly merchantRules: MerchantRulesService,
  ) {}

  /** Never fails the preview: without suggestions every row stays in the current account. */
  async attach(accountId: string, userId: string, preview: BankImportPreviewResponse): Promise<BankImportPreviewResponse> {
    if (preview.status !== 'parsed' || !preview.rows?.length) return preview;
    // A history from another budgeting app brings its own categories and belongs to one account.
    if (OWN_CATEGORY_SOURCES.has(preview.detectedBankId ?? '')) return preview;
    try {
      return await this.suggest(accountId, userId, preview, preview.rows);
    } catch (e) {
      this.logger.warn(`Account suggestion failed: ${(e as Error).message}`);
      return preview;
    }
  }

  private async suggest(
    accountId: string, userId: string, preview: BankImportPreviewResponse, source: ImportRow[],
  ): Promise<BankImportPreviewResponse> {
    const accounts = await this.loadAccounts(accountId, userId);
    if (accounts.length === 0) return preview;
    const ids = accounts.map((a) => a.id);
    const others = ids.filter((id) => id !== accountId);

    const [history, rules, recorded, contentDuplicates] = await Promise.all([
      this.loadHistory(ids, source),
      Promise.all(ids.map((id) => this.merchantRules.getRulesMap(id))),
      this.findRecordedElsewhere(others, userId, source),
      Promise.all(others.map((id) => this.dedup.findContentDuplicates(id, source))),
    ]);
    const index = buildHistoryIndex(history, userId);
    const pickable = new Map(accounts.map((a) => [a.id, new Map(a.categories.map((c) => [c.id, c.type]))]));

    const rows = source.map((row): ImportRow => {
      const next: ImportRow = { ...row };
      const duplicates = others.filter(
        (id, i) => contentDuplicates[i].has(row.idx) || recorded.any.get(row.externalRef)?.has(id),
      );
      if (duplicates.length > 0) next.duplicateAccountIds = duplicates;
      if (row.kind === 'fx') return next;

      const kind = row.kind;
      const key = payeeKey(row);
      const categories: Record<string, string> = {};
      ids.forEach((id, i) => {
        const rule = kind === 'expense' ? rules[i].get(row.merchant?.trim().toLowerCase() ?? '') : undefined;
        const categoryId = suggestCategory(index, id, kind, key, rule);
        if (categoryId && pickable.get(id)?.get(categoryId) === kind) categories[id] = categoryId;
      });
      if (Object.keys(categories).length > 0) next.categorySuggestions = categories;
      // An earlier import put this line there: pointing at it leaves the line unticked, while the
      // user can still move it. Two cards of one bank can carry the same charge, so it never blocks.
      const target = recorded.live.get(row.externalRef) ?? suggestAccount(index, kind, key);
      if (target && target !== accountId) next.suggestedAccountId = target;
      return next;
    });

    return { ...preview, rows, accounts };
  }

  /** The current account first, then the others the user can write to; empty for a viewer. */
  private async loadAccounts(accountId: string, userId: string): Promise<ImportTargetAccount[]> {
    const memberships = await this.prisma.accountMember.findMany({
      where: { userId, role: { not: 'viewer' }, account: { ...LIVE_ACCOUNT, isActive: true } },
      select: { account: { select: { id: true, name: true, type: true, encryptionTier: true } } },
    });
    const all = memberships.map((m) => m.account);
    const current = all.find((a) => a.id === accountId);
    if (!current) return [];
    // Statement lines are saved in plain text, so an encrypted account is not offered.
    const others = DESTINATION_TYPES.has(current.type)
      ? all.filter((a) => a.id !== accountId && DESTINATION_TYPES.has(a.type) && a.encryptionTier === 0)
      : [];
    const targets = [current, ...others];
    const categories = await this.prisma.category.findMany({
      where: {
        OR: [{ isSystem: true }, { accountId: { in: targets.map((a) => a.id) } }],
        isDeleted: false,
        isArchived: false,
      },
      select: {
        id: true, name: true, icon: true, color: true, type: true, systemKey: true, nameCustomized: true,
        accountId: true, isSystem: true,
      },
      orderBy: { name: 'asc' },
    });
    return targets.map((a) => ({
      id: a.id,
      name: a.name,
      categories: categories
        .filter((c) => c.isSystem || c.accountId === a.id)
        .map(({ accountId: _account, isSystem: _system, ...c }) => c),
    }));
  }

  private async loadHistory(accountIds: string[], rows: ImportRow[]): Promise<HistoryRow[]> {
    const newest = Math.max(...rows.map((r) => new Date(r.date).getTime()).filter((n) => !Number.isNaN(n)));
    const since = new Date(newest);
    since.setMonth(since.getMonth() - HISTORY_MONTHS);
    const where = { accountId: { in: accountIds }, isDeleted: false, isDebt: false, date: { gte: since } };
    const [expenses, incomes] = await Promise.all([
      this.prisma.expense.findMany({
        where: { ...where, isPlanned: false, isSplitReceivable: false },
        select: { accountId: true, userId: true, merchant: true, description: true, categoryId: true, isPrivate: true },
        orderBy: { date: 'desc' },
        take: MAX_HISTORY_ROWS,
      }),
      this.prisma.income.findMany({
        where,
        select: { accountId: true, userId: true, description: true, categoryId: true },
        orderBy: { date: 'desc' },
        take: MAX_HISTORY_ROWS,
      }),
    ]);
    return [
      ...expenses.map((e) => ({ ...e, kind: 'expense' as const })),
      ...incomes.map((i) => ({ ...i, kind: 'income' as const, merchant: null })),
    ];
  }

  /**
   * Lines an earlier import of this statement put into another account. `live`: the user's own.
   * `any`: also deleted rows and other members' rows, whose reference still occupies that
   * account's unique key.
   */
  private async findRecordedElsewhere(accountIds: string[], userId: string, rows: ImportRow[]) {
    const live = new Map<string, string>();
    const any = new Map<string, Set<string>>();
    if (accountIds.length === 0) return { live, any };
    const where = { accountId: { in: accountIds }, externalRef: { in: rows.map((r) => r.externalRef) } };
    const select = { accountId: true, externalRef: true, isDeleted: true, userId: true } as const;
    const found = await Promise.all([
      runExternalRefLookup(() => this.prisma.expense.findMany({ where, select })),
      this.prisma.income.findMany({ where, select }),
      this.prisma.currencyExchange.findMany({ where, select }),
    ]);
    for (const r of found.flat()) {
      const ref = r.externalRef!;
      any.set(ref, (any.get(ref) ?? new Set()).add(r.accountId));
      if (!r.isDeleted && r.userId === userId) live.set(ref, r.accountId);
    }
    return { live, any };
  }
}
