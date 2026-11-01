import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { OAuthGrant, OAuthRevokedBy } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import type { PublicScope } from './oauth-scopes';

function isP2002(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

/**
 * A grant is one user's consent for one app (`clientDbId` = OAuthClient.id) on one account.
 * At most one ACTIVE grant per (client, user, account), enforced by the raw partial unique index
 * `oauth_grants_active_key` (Prisma cannot model it, so there is no `upsert` target).
 */
@Injectable()
export class OAuthGrantsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Re-approval reuses the active grant and REPLACES its scopes (the consent screen just showed
   * exactly these). Find-then-create is not atomic: a concurrent approve that loses the race hits
   * the partial index (P2002), so it re-fetches the winner's row and updates that instead.
   */
  async upsertActive(
    clientDbId: string,
    userId: string,
    accountId: string,
    scopes: PublicScope[],
  ): Promise<{ grant: OAuthGrant; isNew: boolean }> {
    const where = { clientId: clientDbId, userId, accountId, revokedAt: null };
    const existing = await this.prisma.oAuthGrant.findFirst({ where });
    if (existing) {
      return { grant: await this.replaceScopes(existing.id, scopes), isNew: false };
    }
    try {
      const grant = await this.prisma.oAuthGrant.create({
        data: { clientId: clientDbId, userId, accountId, scopes },
      });
      return { grant, isNew: true };
    } catch (e) {
      if (!isP2002(e)) throw e;
      const winner = await this.prisma.oAuthGrant.findFirst({ where });
      if (!winner) throw e;
      return { grant: await this.replaceScopes(winner.id, scopes), isNew: false };
    }
  }

  /** Revokes the grant (idempotent: an already-revoked grant keeps its original stamp) and deletes its tokens. */
  async revoke(grantId: string, by: OAuthRevokedBy): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.oAuthToken.deleteMany({ where: { grantId } }),
      this.prisma.oAuthGrant.updateMany({
        where: { id: grantId, revokedAt: null },
        data: { revokedAt: new Date(), revokedBy: by },
      }),
    ]);
  }

  private replaceScopes(id: string, scopes: PublicScope[]): Promise<OAuthGrant> {
    return this.prisma.oAuthGrant.update({ where: { id }, data: { scopes } });
  }
}
