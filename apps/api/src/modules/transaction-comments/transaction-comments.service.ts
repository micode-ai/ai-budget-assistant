import { currentViewerId } from '../../common/privacy/privacy-context';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { logFireAndForget } from '../../common/utils/fire-and-forget';
import { CommentEntityType, COMMENT_ENTITY_TYPES, CreateTransactionCommentDto } from './dto';
import { commentPushCopy } from './comment-push-copy';

export interface TransactionCommentResponse {
  id: string;
  entityType: CommentEntityType;
  entityId: string;
  authorUserId: string;
  authorName: string | null;
  body: string;
  createdAt: Date;
}

@Injectable()
export class TransactionCommentsService {
  private readonly logger = new Logger(TransactionCommentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Comments exist only on non-personal, non-encrypted accounts. */
  private async assertEnabled(accountId: string): Promise<void> {
    const account = await this.prisma.account.findUnique({
      where: { id: accountId },
      select: { type: true, encryptionEnabled: true, encryptionTier: true },
    });
    if (!account) throw new NotFoundException('Account not found');
    if (account.type === 'personal') {
      throw new ForbiddenException('Comments are only available on shared accounts');
    }
    // The server cannot encrypt a comment body, and a plaintext comment under an
    // E2EE account would leak the very thing the account hides.
    if (account.encryptionEnabled || account.encryptionTier > 0) {
      throw new ForbiddenException('Comments are disabled on encrypted accounts');
    }
  }

  /** Resolves an id OR clientId to the server PK, scoped to the account. */
  private async resolveEntity(
    accountId: string,
    entityType: CommentEntityType,
    idOrClientId: string,
  ): Promise<{ id: string; userId: string }> {
    const where = { accountId, OR: [{ id: idOrClientId }, { clientId: idOrClientId }] };
    const row =
      entityType === 'expense'
        ? await this.prisma.expense.findFirst({ where, select: { id: true, userId: true, isPrivate: true } })
        : await this.prisma.income.findFirst({ where, select: { id: true, userId: true } });
    // No comment thread on somebody else's private expense: to them it is not there.
    if (!row || ('isPrivate' in row && row.isPrivate && row.userId !== currentViewerId())) {
      throw new NotFoundException('Transaction not found');
    }
    return row;
  }

  private assertType(entityType: string): asserts entityType is CommentEntityType {
    if (!(COMMENT_ENTITY_TYPES as readonly string[]).includes(entityType)) {
      throw new BadRequestException('entityType must be expense or income');
    }
  }

  async list(
    accountId: string,
    entityType: string,
    entityId: string,
  ): Promise<TransactionCommentResponse[]> {
    this.assertType(entityType);
    await this.assertEnabled(accountId);
    const entity = await this.resolveEntity(accountId, entityType, entityId);
    const rows = await this.prisma.transactionComment.findMany({
      where: { accountId, entityType, entityId: entity.id },
      orderBy: { createdAt: 'asc' },
      take: 200,
      include: { author: { select: { name: true } } },
    });
    return rows.map((r) => this.toResponse(r));
  }

  async create(
    accountId: string,
    userId: string,
    dto: CreateTransactionCommentDto,
  ): Promise<TransactionCommentResponse> {
    const body = dto.body.trim();
    if (!body) throw new BadRequestException('Comment body is empty');
    await this.assertEnabled(accountId);
    const entity = await this.resolveEntity(accountId, dto.entityType, dto.entityId);

    const row = await this.prisma.transactionComment.create({
      data: {
        accountId,
        entityType: dto.entityType,
        entityId: entity.id,
        authorUserId: userId,
        body,
      },
      include: { author: { select: { name: true } } },
    });

    // Fire-and-forget: a lost push must never fail the comment.
    if (entity.userId !== userId) {
      const authorName = row.author?.name ?? '';
      const preview = body.length > 140 ? `${body.slice(0, 137)}...` : body;
      void this.notifications
        .sendToUser(
          entity.userId,
          (lang) => commentPushCopy(lang).title(authorName),
          () => preview,
          {
            transactionCommentEntityType: dto.entityType,
            transactionCommentEntityId: entity.id,
            // The tap switches to this account first: a shared account is rarely the current one.
            accountId,
          },
          'shared_expense',
        )
        .catch(logFireAndForget(this.logger, 'TransactionCommentsService.pushCreator'));
    }
    return this.toResponse(row);
  }

  /** Authors delete only their own comment. */
  async remove(accountId: string, userId: string, id: string): Promise<{ deleted: true }> {
    const row = await this.prisma.transactionComment.findFirst({
      where: { id, accountId },
      select: { id: true, authorUserId: true },
    });
    if (!row) throw new NotFoundException('Comment not found');
    if (row.authorUserId !== userId) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await this.prisma.transactionComment.delete({ where: { id } });
    return { deleted: true };
  }

  /**
   * Comment counts for list badges, keyed by the ids the CALLER sent. A device
   * addresses an unsynced-then-synced row by its clientId, while comments are
   * stored against the server PK, so each incoming id is resolved (id OR
   * clientId, inside the account) before counting and mapped back after.
   * {} where comments are disabled.
   */
  async counts(
    accountId: string,
    entityType: string,
    ids: string[],
  ): Promise<Record<string, number>> {
    this.assertType(entityType);
    const wanted = Array.from(new Set(ids)).slice(0, 200);
    if (wanted.length === 0) return {};
    try {
      await this.assertEnabled(accountId);
    } catch {
      return {};
    }
    const where = {
      accountId,
      OR: [{ id: { in: wanted } }, { clientId: { in: wanted } }],
    };
    const select = { id: true, clientId: true } as const;
    const rows: { id: string; clientId: string | null }[] =
      entityType === 'expense'
        ? await this.prisma.expense.findMany({ where, select })
        : await this.prisma.income.findMany({ where, select });
    const wantedSet = new Set(wanted);
    // server PK -> the incoming ids that named it (an id and its clientId may both be sent).
    const askedBy = new Map<string, string[]>();
    for (const r of rows) {
      const names = [r.id, r.clientId].filter((v): v is string => !!v && wantedSet.has(v));
      if (names.length) askedBy.set(r.id, names);
    }
    if (askedBy.size === 0) return {};
    const grouped = await this.prisma.transactionComment.groupBy({
      by: ['entityId'],
      where: { accountId, entityType, entityId: { in: Array.from(askedBy.keys()) } },
      _count: { _all: true },
    });
    const out: Record<string, number> = {};
    for (const g of grouped) {
      for (const name of askedBy.get(g.entityId) ?? []) out[name] = g._count._all;
    }
    return out;
  }

  private toResponse(r: {
    id: string;
    entityType: string;
    entityId: string;
    authorUserId: string;
    body: string;
    createdAt: Date;
    author?: { name: string | null } | null;
  }): TransactionCommentResponse {
    return {
      id: r.id,
      entityType: r.entityType as CommentEntityType,
      entityId: r.entityId,
      authorUserId: r.authorUserId,
      authorName: r.author?.name ?? null,
      body: r.body,
      createdAt: r.createdAt,
    };
  }
}
