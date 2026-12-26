import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { CacheService } from './cache/cache.service';
import { ExpenseCrossAccountService } from '../modules/expenses/expense-cross-account.service';
import { OTHER_ACCOUNT_LOOKBACK_DAYS, findOtherAccountMerchants } from '../modules/insights/context-hints.util';

/**
 * "This shop usually goes to another account — move it?" after a bot saves an expense (ABA-948).
 *
 * The bot counterpart of the app's context hint H15. A bot writes to the account picked with
 * `/account`, and that choice persists — switch once to the family account and forget, and every
 * later expense lands there. Right after a save, the same rule as the app's hint
 * (`findOtherAccountMerchants`) is asked for the ONE saved row, keyed by its merchant or, for a typed
 * or chat expense with no merchant, its description. A match gets one button that moves the row
 * through the normal move path (`ExpenseCrossAccountService.moveToAccount`). Ignoring the button
 * changes nothing, so there is no "it's right" button.
 *
 * Shared by the Telegram, WhatsApp and Slack handlers, each rendering its own button with its own
 * prefix. The offer is one Redis TTL key, never a module-level Map (wiped on deploy).
 */

export type BotMovePrefix = 'telegram' | 'wa' | 'slack';

export const ACCOUNT_MOVE_OFFER_TTL_SEC = 24 * 60 * 60;
/** A shorter key ("tea", "bus") matches too much to name an account by. */
const MIN_KEY_LENGTH = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export const accountMoveOfferKey = (prefix: BotMovePrefix, offerId: string) => `${prefix}:acct_move:${offerId}`;

export interface AccountMoveOffer {
  userId: string;
  /** Server PK of the saved expense. */
  expenseId: string;
  sourceAccountId: string;
  targetAccountId: string;
  targetAccountName: string;
  /** What the rule matched on, as the user wrote it. */
  label: string;
}

export interface AccountMoveRequest {
  userId: string;
  accountId: string;
  expenseId: string;
  merchant?: string | null;
  description?: string | null;
}

export type AccountMoveResult =
  | { status: 'moved'; offer: AccountMoveOffer }
  /** The offer is gone (TTL, already used) or the row is no longer there. */
  | { status: 'expired' }
  /** Someone else's button (a Telegram group, a Slack channel): ignored. */
  | { status: 'not_owner' }
  | { status: 'viewer' }
  /** The target already holds the same bank transaction (409 EXPENSE_ALREADY_IN_TARGET). */
  | { status: 'already'; offer: AccountMoveOffer }
  | { status: 'failed'; offer: AccountMoveOffer };

type Translate = (key: string, lang: string | undefined, params?: Record<string, string>) => string;
const identity = (s: string) => s;
/** Keeps a long name from pushing the message past a platform limit. */
const shortName = (name: string) => (name.length > 40 ? `${name.slice(0, 39)}…` : name);

/** The params every account-move message shares; `escape` is Telegram's HTML escaper (user text). */
export function accountMoveParams(offer: AccountMoveOffer, escape: (s: string) => string = identity): Record<string, string> {
  return { label: escape(shortName(offer.label)), account: escape(shortName(offer.targetAccountName)) };
}

/** The offer message under the saved expense. */
export function buildAccountMoveText(
  offer: AccountMoveOffer,
  translate: Translate,
  lang: string | undefined,
  escape: (s: string) => string = identity,
): string {
  return translate('accountMoveOffer', lang, accountMoveParams(offer, escape));
}

/** The expense a confirmed chat action created (`create_expense`), or null for any other action. */
export function confirmedExpense(
  actionResult: unknown,
): { id: string; description: string | null } | null {
  const r = actionResult as { actionType?: string; success?: boolean; data?: { id?: unknown; description?: unknown } } | null;
  if (!r || r.actionType !== 'create_expense' || !r.success || typeof r.data?.id !== 'string') return null;
  return { id: r.data.id, description: typeof r.data.description === 'string' ? r.data.description : null };
}

@Injectable()
export class BotAccountMoveService {
  private readonly logger = new Logger(BotAccountMoveService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly crossAccount: ExpenseCrossAccountService,
  ) {}

  /**
   * The offer for a just-saved expense, or null. Only accounts the user can write to, unencrypted
   * and not archived take part, the source included — the same set as the app's H15. The saved row
   * itself is counted on the source account; the rule tolerates that one row.
   */
  async createOffer(
    prefix: BotMovePrefix,
    req: AccountMoveRequest,
  ): Promise<{ offerId: string; offer: AccountMoveOffer } | null> {
    const merchant = (req.merchant ?? '').trim();
    const field: 'merchant' | 'description' = merchant ? 'merchant' : 'description';
    const label = merchant || (req.description ?? '').trim();
    if (label.length < MIN_KEY_LENGTH) return null;

    const memberships = await this.prisma.accountMember.findMany({
      where: { userId: req.userId },
      select: { role: true, account: { select: { id: true, name: true, encryptionTier: true, tripStatus: true, archivedAt: true } } },
    });
    const eligible = memberships.filter(
      (m) => m.role !== 'viewer' && (m.account.encryptionTier ?? 0) === 0 && m.account.tripStatus !== 'archived' && !m.account.archivedAt,
    );
    if (!eligible.some((m) => m.account.id === req.accountId) || eligible.length < 2) return null;
    const names = new Map(eligible.map((m) => [m.account.id, m.account.name]));

    const groups = await this.prisma.expense.groupBy({
      by: ['accountId'],
      where: {
        accountId: { in: [...names.keys()] },
        [field]: { equals: label, mode: 'insensitive' },
        isDeleted: false,
        isPlanned: false,
        isDebt: false,
        isSplitReceivable: false,
        source: { not: 'group' },
        date: { gte: new Date(Date.now() - OTHER_ACCOUNT_LOOKBACK_DAYS * DAY_MS) },
      },
      _count: { _all: true },
      _max: { date: true },
    });
    const [hit] = findOtherAccountMerchants(
      groups.map((g) => ({
        accountId: g.accountId,
        merchant: label,
        count: g._count._all,
        latest: g._max.date ?? new Date(0),
      })),
      req.accountId,
      names,
    );
    if (!hit) return null;

    const offerId = randomUUID();
    const offer: AccountMoveOffer = {
      userId: req.userId,
      expenseId: req.expenseId,
      sourceAccountId: req.accountId,
      targetAccountId: hit.accountId,
      targetAccountName: hit.accountName,
      label,
    };
    await this.cache.set(accountMoveOfferKey(prefix, offerId), offer, ACCOUNT_MOVE_OFFER_TTL_SEC);
    return { offerId, offer };
  }

  /** The button: re-checks the presser and their role on the source, then moves the row once. */
  async move(prefix: BotMovePrefix, offerId: string, userId: string): Promise<AccountMoveResult> {
    const key = accountMoveOfferKey(prefix, offerId);
    const offer = await this.cache.get<AccountMoveOffer>(key);
    if (!offer) return { status: 'expired' };
    if (offer.userId !== userId) return { status: 'not_owner' };

    // The controller's ViewerBlockGuard/TripArchivedGuard guard the SOURCE; a bot has no guard, so
    // check it here. The service itself checks the target.
    const source = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId: offer.sourceAccountId, userId } },
      select: { role: true, account: { select: { tripStatus: true, archivedAt: true } } },
    });
    if (!source || source.role === 'viewer' || source.account.tripStatus === 'archived' || source.account.archivedAt) return { status: 'viewer' };

    try {
      await this.crossAccount.moveToAccount(offer.sourceAccountId, userId, offer.expenseId, {
        targetAccountId: offer.targetAccountId,
      });
      await this.cache.del(key);
      return { status: 'moved', offer };
    } catch (e) {
      if (e instanceof ConflictException) {
        await this.cache.del(key);
        return { status: 'already', offer };
      }
      if (e instanceof NotFoundException) {
        // Moved or deleted since (in the app, or a second tap).
        await this.cache.del(key);
        return { status: 'expired' };
      }
      this.logger.warn(`account move failed: ${e}`);
      return { status: 'failed', offer };
    }
  }
}
