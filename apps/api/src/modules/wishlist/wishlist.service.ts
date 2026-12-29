import { LIVE_ACCOUNT } from '../../common/utils/account-state';
import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import type { WishlistItem as WishlistRow } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SafeToSpendService } from '../insights/safe-to-spend.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { paginateById } from '../../common/utils/paginate';
import { wishlistTitle, wishlistBody } from './wishlist-i18n';
import type { WishlistItem, WishlistSummary, AffordabilityVerdict } from '@budget/shared-types';
import type { CreateWishlistItemApiDto } from './dto';

const HOUR_MS = 3_600_000;
/** Cap on rows shown in one list: the verdict costs a cashflow compute per row. */
const MAX_LIST = 100;
// Each affordability verdict runs several queries; with up to MAX_LIST open rows an unbounded
// Promise.all would hold the whole connection pool (prod connection_limit=10).
const VERDICT_CONCURRENCY = 3;
const BATCH = 100;

@Injectable()
export class WishlistService {
  private readonly logger = new Logger(WishlistService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly safeToSpend: SafeToSpendService,
  ) {}

  private toResponse(row: WishlistRow, affordability?: AffordabilityVerdict | null): WishlistItem {
    return {
      id: row.id,
      accountId: row.accountId,
      name: row.name,
      price: Number(row.price),
      currency: row.currency,
      url: row.url ?? undefined,
      waitHours: row.waitHours,
      remindAt: row.remindAt.toISOString(),
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      ...(affordability !== undefined ? { affordability } : {}),
    };
  }

  async create(accountId: string, userId: string, dto: CreateWishlistItemApiDto): Promise<WishlistItem> {
    const row = await this.prisma.wishlistItem.create({
      data: {
        accountId,
        userId,
        name: dto.name.trim(),
        price: dto.price,
        currency: dto.currency.toUpperCase(),
        url: dto.url ?? null,
        waitHours: dto.waitHours,
        remindAt: new Date(Date.now() + dto.waitHours * HOUR_MS),
      },
    });
    return this.toResponse(row);
  }

  /** Personal list: a want belongs to the user, even inside a shared account. */
  async findAll(accountId: string, userId: string): Promise<WishlistSummary> {
    const [open, dropped, user] = await Promise.all([
      this.prisma.wishlistItem.findMany({
        where: { accountId, userId, status: { in: ['WAITING', 'READY'] } },
        orderBy: { remindAt: 'asc' },
        take: MAX_LIST,
      }),
      this.prisma.wishlistItem.findMany({
        where: { accountId, userId, status: 'DROPPED' },
        select: { price: true, currency: true },
      }),
      this.prisma.user.findUnique({ where: { id: userId }, select: { currencyCode: true } }),
    ]);

    const baseCurrency = user?.currencyCode ?? 'USD';
    const items: WishlistItem[] = [];
    for (let i = 0; i < open.length; i += VERDICT_CONCURRENCY) {
      const chunk = await Promise.all(open.slice(i, i + VERDICT_CONCURRENCY).map(async (row) => {
        let verdict: AffordabilityVerdict | null = null;
        try {
          verdict = await this.safeToSpend.checkAffordability(
            accountId,
            userId,
            baseCurrency,
            Number(row.price),
            row.currency,
          );
        } catch (e) {
          // A failed verdict must not hide the item — the countdown is the core value.
          this.logger.warn(`affordability failed for wishlist item ${row.id}: ${(e as Error).message}`);
        }
        return this.toResponse(row, verdict);
      }));
      items.push(...chunk);
    }

    const savedByWaiting: Record<string, number> = {};
    for (const d of dropped) {
      savedByWaiting[d.currency] =
        Math.round(((savedByWaiting[d.currency] ?? 0) + Number(d.price)) * 100) / 100;
    }
    return { items, savedByWaiting, droppedCount: dropped.length };
  }

  private async findOwned(id: string, accountId: string, userId: string): Promise<WishlistRow> {
    const row = await this.prisma.wishlistItem.findFirst({ where: { id, accountId, userId } });
    if (!row) throw new NotFoundException('Wishlist item not found');
    return row;
  }

  /** Only an open item can be resolved; the CAS keeps a double tap from counting twice. */
  private async resolve(id: string, accountId: string, userId: string, status: 'BOUGHT' | 'DROPPED') {
    const row = await this.findOwned(id, accountId, userId);
    const decidedAt = new Date();
    const res = await this.prisma.wishlistItem.updateMany({
      where: { id: row.id, status: { in: ['WAITING', 'READY'] } },
      data: { status, decidedAt },
    });
    if (res.count === 0) throw new ConflictException('Wishlist item already decided');
    return this.toResponse({ ...row, status, decidedAt });
  }

  buy(id: string, accountId: string, userId: string) {
    return this.resolve(id, accountId, userId, 'BOUGHT');
  }

  drop(id: string, accountId: string, userId: string) {
    return this.resolve(id, accountId, userId, 'DROPPED');
  }

  async remove(id: string, accountId: string, userId: string): Promise<void> {
    const row = await this.findOwned(id, accountId, userId);
    await this.prisma.wishlistItem.delete({ where: { id: row.id } });
  }

  /**
   * Hourly sweep: WAITING items whose wait is over become READY and the owner gets one push.
   * The status flip is a CAS (`updateMany` on WAITING) so overlapping runs notify once.
   */
  async processDue(now: Date = new Date()): Promise<number> {
    let notified = 0;
    for await (const batch of paginateById<WishlistRow>(
      (cursor) =>
        this.prisma.wishlistItem.findMany({
          // `id > cursor`, not cursor + skip: the batch before has left WAITING, so skip would drop a due row.
          where: {
            status: 'WAITING',
            remindAt: { lte: now },
            account: LIVE_ACCOUNT,
            ...(cursor ? { id: { gt: cursor } } : {}),
          },
          orderBy: { id: 'asc' },
          take: BATCH,
        }),
      BATCH,
    )) {
      for (const row of batch) {
        const claimed = await this.prisma.wishlistItem.updateMany({
          where: { id: row.id, status: 'WAITING' },
          data: { status: 'READY', notifiedAt: now },
        });
        if (claimed.count === 0) continue;
        const price = `${Number(row.price)} ${row.currency}`;
        void this.notifications
          .sendToUser(
            row.userId,
            (lang) => wishlistTitle(lang),
            (lang) => wishlistBody(lang, row.name, price),
            { type: 'wishlist_ready', wishlistItemId: row.id, accountId: row.accountId },
          )
          .catch(logFireAndForget(this.logger, 'WishlistService.pushReady'));
        notified++;
      }
    }
    return notified;
  }
}
