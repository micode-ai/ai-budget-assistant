import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { expensePayee, DUP_DAY_MS } from '../anomaly/anomaly-helpers.util';
import { FamilyFeedService } from '../family-feed/family-feed.service';
import { CommunityPriceService } from '../community-prices/community-price.service';
import { InflationShieldTrackingService } from '../insights/inflation-shield-tracking.service';
import { ProductRulesService } from '../merchant-rules/product-rules.service';
import { WalletCurrencyService } from '../wallet/wallet-currency.service';
import { invalidateExpenseChatCache } from './expense-cache.util';
import { ExpenseCrossAccountService } from './expense-cross-account.service';
import { RECEIPT_MERGEABLE_SOURCES } from './receipt-duplicate.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { GroupBudgetMirrorService } from '../groups/group-budget-mirror.service';

/** The subset of a persisted Expense row the post-create hook chain needs. */
export interface ExpenseCreatedHookExpense {
  isPrivate?: boolean | null;
  id: string;
  amount: unknown;
  currencyCode: string;
  source: string | null;
}


export interface ExpenseCreatedHookOptions {
  /** The bank-captured row the user chose to merge this receipt into. */
  mergeWithExpenseId?: string;
  /** Server-signed scan token (ABA-642). Verified by the community-price service, never stored. */
  scanAttestation?: string;
}

/** The records a late bank push may be folded into: a scan, a bank import, or what the user entered. */
const PUSH_ABSORBING_SOURCES = ['ocr', ...RECEIPT_MERGEABLE_SOURCES.filter((s) => s !== 'notification')];

/** A resolved, already-server-categorized receipt line, ready to teach a product rule. */
export interface LearnableExpenseItem {
  /**
   * The receipt's own printed line. Must be the SAME string the classifier
   * looks rules up by (`ClassifyLine.ruleKey`) — teaching under one key and
   * reading under another is exactly the bug this replaced.
   */
  ruleKey: string;
  categoryId: string;
}

/**
 * The post-create fire-and-forget hook chain, extracted out of ExpensesService
 * (see docs/tech-debt/expenses-service-regrowth-after-split.md). A new "what
 * happens after an expense is created" feature belongs HERE — a new
 * `@Optional()` sibling-service injection plus a new branch in
 * `onExpenseCreated` — not another constructor param and inline `.catch()` on
 * `ExpensesService` itself, which is exactly how that class regrew after the
 * ABA-368 split (bulkUpdate -> ExpenseBulkService,
 * mergeExpenses/moveToAccount -> ExpenseCrossAccountService).
 *
 * `ExpensesService.create()` calls `onExpenseCreated()` exactly once,
 * fire-and-forget, only for genuinely new expenses (`result.isNew`).
 * `onExpenseCreated` never throws into the caller — every branch already
 * swallows its own errors.
 */
@Injectable()
export class ExpenseCreatedHooksService {
  private readonly logger = new Logger(ExpenseCreatedHooksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly anomalyService: AnomalyService,
    private readonly cacheService: CacheService,
    @Optional() private readonly familyFeed?: FamilyFeedService,
    @Optional() private readonly communityPrices?: CommunityPriceService,
    @Optional() private readonly shieldTracking?: InflationShieldTrackingService,
    @Optional() private readonly productRules?: ProductRulesService,
    @Optional() private readonly walletCurrency?: WalletCurrencyService,
    @Optional() private readonly crossAccount?: ExpenseCrossAccountService,
    @Optional() private readonly groupMirror?: GroupBudgetMirrorService,
  ) {}

  /**
   * The user ticked "merge with the bank's record" on the receipt scan screen.
   * The receipt is the survivor (it carries the items, image, category and the
   * shop's real name); the bank copy is folded in and soft-deleted, exactly as
   * the post-save `possible_merge` suggestion would have done — just without
   * the round trip through an alert.
   *
   * SAFETY: only an `ocr` row may ask, and only a bank-captured or
   * user-entered row (`RECEIPT_MERGEABLE_SOURCES`) in the same account can be
   * folded, or a scan with no line items (ABA-1073) — never another itemised
   * receipt, an API, group or recurring row.
   */
  private async mergeBankCopy(accountId: string, userId: string, receiptId: string, bankId: string): Promise<void> {
    if (!this.crossAccount) return;
    const bank = await this.prisma.expense.findFirst({
      where: {
        accountId,
        isDeleted: false,
        id: { not: receiptId },
        AND: [
          { OR: [{ id: bankId }, { clientId: bankId }] },
          {
            OR: [
              { source: { in: [...RECEIPT_MERGEABLE_SOURCES] } },
              { source: 'ocr', items: { none: { isDeleted: false } } },
            ],
          },
        ],
      },
      select: { id: true },
    });
    if (!bank) return;
    await this.crossAccount.mergeExpenses(accountId, userId, { keepId: receiptId, mergeId: bank.id });
  }

  /**
   * Tier 1 Case A — stub-yield reconciliation.
   * Called AFTER the create transaction commits (to keep the create lock short)
   * and BEFORE anomalyService.checkExpense fires (so detectDuplicateCharge
   * won't see the already-reconciled stub and raise a spurious alert).
   *
   * Finds a non-deleted source:'notification' expense in the same account that
   * satisfies predicate P (same amount + currency + date ±1 day + same payee)
   * and soft-deletes it. SAFETY: only source:'notification' rows are candidates —
   * two genuine non-notification expenses can never delete each other.
   */
  private async reconcileNotificationStub(accountId: string, newExpenseId: string): Promise<void> {
    const e = await this.prisma.expense.findFirst({
      where: { id: newExpenseId, accountId, isDeleted: false },
      select: {
        id: true,
        amount: true,
        currencyCode: true,
        date: true,
        merchant: true,
        description: true,
      },
    });
    if (!e) return;

    const label = expensePayee(e as any);
    if (!label) return; // unidentifiable — never dedup blank vs blank

    const stubs = await this.prisma.expense.findMany({
      where: {
        accountId,
        isDeleted: false,
        source: 'notification',
        id: { not: e.id },
        amount: e.amount as any,
        currencyCode: e.currencyCode,
        date: {
          gte: new Date((e.date as Date).getTime() - DUP_DAY_MS),
          lte: new Date((e.date as Date).getTime() + DUP_DAY_MS),
        },
      },
      select: { id: true, merchant: true, description: true },
    });

    const stub = stubs.find((s) => expensePayee(s as any) === label);
    if (!stub) return;

    await this.prisma.expense.update({
      where: { id: stub.id },
      select: { id: true },
      data: { isDeleted: true, syncVersion: { increment: 1 } },
    });

    // The stub may already carry a duplicate_charge alert — drop it so it doesn't
    // dead-end on the now-deleted stub.
    void this.anomalyService.dismissForExpense(accountId, stub.id);

    // Also invalidate the cache since we mutated a row outside the main transaction.
    await invalidateExpenseChatCache(this.cacheService, accountId);
  }

  /**
   * The mirror of Case A: the bank push arrives AFTER the purchase was already
   * recorded (the receipt scanned at the till, the push seconds later). The phone
   * skips such a push only when it already holds the other record, so the server
   * has to catch the rest.
   *
   * Exact predicate P only (amount, currency, ±1 day, same payee label); a loose
   * match stays a suggestion. One record absorbs one push: every other push for the
   * same purchase, removed or not, uses up one record, so a second real purchase
   * of the same amount is kept. Returns whether the push was folded in.
   */
  private async absorbLatePush(accountId: string, userId: string, pushId: string): Promise<boolean> {
    if (!this.crossAccount) return false;
    const push = await this.prisma.expense.findFirst({
      where: { id: pushId, accountId, isDeleted: false, source: 'notification', encryptedPayload: null },
      select: { id: true, amount: true, currencyCode: true, date: true, merchant: true, description: true },
    });
    const label = push ? expensePayee(push) : '';
    if (!push || !label) return false;

    const rows = await this.prisma.expense.findMany({
      where: {
        accountId,
        id: { not: push.id },
        amount: push.amount,
        currencyCode: push.currencyCode,
        date: {
          gte: new Date(push.date.getTime() - DUP_DAY_MS),
          lte: new Date(push.date.getTime() + DUP_DAY_MS),
        },
        OR: [
          {
            isDeleted: false,
            source: { in: PUSH_ABSORBING_SOURCES },
            isPrivate: false,
            isPlanned: false,
            isSplitReceivable: false,
            encryptedPayload: null,
          },
          { source: 'notification' },
        ],
      },
      select: { id: true, merchant: true, description: true, source: true },
      orderBy: { createdAt: 'asc' },
    });
    const same = rows.filter((row) => expensePayee(row) === label);
    const records = same.filter((row) => row.source !== 'notification');
    const used = same.length - records.length;
    if (records.length <= used) return false;

    await this.crossAccount.mergeExpenses(accountId, userId, { keepId: records[used].id, mergeId: push.id });
    return true;
  }

  /** An existing expense just turned private: take back what was already said about it. */
  async retractShared(accountId: string, expenseId: string): Promise<void> {
    await this.prisma.familyFeedEvent.deleteMany({ where: { accountId, entityId: expenseId } });
    await this.anomalyService.dismissForExpense(accountId, expenseId);
  }

  /**
   * Run every post-create side effect for a genuinely new expense.
   * `learnableItems` must already be the RESOLVED (server categoryId,
   * non-empty canonicalName/description) list — computing it from
   * `dto.items`/`resolvedItemCategoryIds` is the caller's job
   * (`ExpensesService.create()`), since that's where the raw dto and the
   * resolved-per-index category ids both live.
   */
  async onExpenseCreated(
    accountId: string,
    userId: string,
    expense: ExpenseCreatedHookExpense,
    learnableItems: LearnableExpenseItem[],
    options: ExpenseCreatedHookOptions = {},
  ): Promise<void> {
    // ORDERING IS CRITICAL: reconcileNotificationStub must run BEFORE checkExpense
    // so detectDuplicateCharge sees the stub already gone (isDeleted:true) and
    // does not raise a spurious duplicate_charge alert for the auto-reconciled pair.
    // A private expense is announced to nobody and teaches no account-wide rule.
    const isPrivate = !!expense.isPrivate;
    const run = async () => {
      // The user's explicit merge goes first, so checkExpense never sees the
      // bank copy and raises no possible_merge alert for a pair already merged.
      if (expense.source === 'ocr' && options.mergeWithExpenseId) {
        await this.mergeBankCopy(accountId, userId, expense.id, options.mergeWithExpenseId).catch(
          logFireAndForget(this.logger, 'ExpenseCreatedHooksService.mergeBankCopy'),
        );
      }
      // A receipt scan is NOT reconciled silently: detectDuplicateCharge pairs it
      // with the push loosely and offers a merge, which carries the receipt's
      // items and image onto the survivor (ABA-625).
      if (expense.source !== 'notification' && expense.source !== 'ocr') {
        // Case A: a richer source supersedes the stub. Soft-delete any matching
        // source:'notification' stub. SAFETY: query is hard-scoped to notification
        // rows — two genuine non-notification expenses can never delete each other.
        await this.reconcileNotificationStub(accountId, expense.id).catch(
          logFireAndForget(this.logger, 'ExpenseCreatedHooksService.reconcileNotificationStub'),
        );
      }
      const absorbed =
        expense.source === 'notification' && !isPrivate
          ? await this.absorbLatePush(accountId, userId, expense.id).catch((e) => {
              logFireAndForget(this.logger, 'ExpenseCreatedHooksService.absorbLatePush')(e);
              return false;
            })
          : false;
      if (!isPrivate && !absorbed) await this.anomalyService
        .checkExpense(accountId, userId, expense.id)
        .catch(logFireAndForget(this.logger, 'ExpenseCreatedHooksService.checkExpense'));
      // ABA-660: a captured payment may be one of the user's group cash legs (budget mirror). Last, so
      // a notification stub the reconciliation above just removed is never the row that gets linked.
      if (expense.source !== 'group') this.groupMirror?.afterPersonalWrite(accountId, userId);
    };
    void run().catch(logFireAndForget(this.logger, 'ExpenseCreatedHooksService.onExpenseCreated#run'));

    // fire-and-forget: record in family feed (non-personal accounts only)
    if (!isPrivate) void this.familyFeed
      ?.recordEvent(accountId, userId, 'EXPENSE_ADDED', expense.id, {
        amount: Number(expense.amount),
        currency: expense.currencyCode,
      })
      .catch(logFireAndForget(this.logger, 'ExpenseCreatedHooksService.recordEvent'));

    // fire-and-forget: contribute to the community price corpus (ABA-335/ABA-642).
    // This is the ONLY contribution site: it needs a valid server-signed scan token,
    // so an item edit through sync can never re-vote. Consent, E2EE, eligibility and
    // rate limits are gated inside the service; never throws.
    if (!isPrivate) void this.communityPrices
      ?.recordContribution(accountId, userId, expense.id, options.scanAttestation)
      .catch(logFireAndForget(this.logger, 'ExpenseCreatedHooksService.recordContribution'));

    // fire-and-forget: credit any active inflation-shield recommendation this
    // purchase acts on (realized-savings tracking). Never throws.
    void this.shieldTracking
      ?.reconcilePurchase(accountId, expense.id)
      .catch(logFireAndForget(this.logger, 'ExpenseCreatedHooksService.reconcilePurchase'));

    // A new expense changes the shield's inputs (new price point) and may have
    // just reconciled a recommendation — bust the cached shield so the next read
    // recomputes. Fire-and-forget; never throws.
    void this.cacheService
      .delByPrefix(`shield:${accountId}:`)
      .catch(logFireAndForget(this.logger, 'ExpenseCreatedHooksService.invalidateShieldCache'));

    // fire-and-forget: teach a product rule from every categorized receipt
    // line, so the next receipt containing that product classifies for free.
    // `learnableItems` already carries the RESOLVED server categoryId, not the
    // raw client-supplied one — the rule map is consumed elsewhere as a real
    // server categoryId. Never throws: ProductRulesService.upsertRules already
    // never throws on its own, and the .catch here is the belt-and-suspenders
    // guarantee for this call site specifically.
    if (!isPrivate && learnableItems.length > 0) {
      void this.productRules
        ?.upsertRules(accountId, learnableItems)
        .catch(logFireAndForget(this.logger, 'ExpenseCreatedHooksService.upsertRules'));
    }

    // fire-and-forget: spending in a currency the wallet has no row for yet
    // must still produce a balance card, instead of the money being invisible
    // until somebody manually sets an initial balance for that currency
    // (ABA-431). Never throws; the read path derives it anyway if this misses.
    void this.walletCurrency
      ?.ensureCurrencies(accountId, userId, [expense.currencyCode])
      .catch(logFireAndForget(this.logger, 'ExpenseCreatedHooksService.ensureCurrencies'));
  }
}
