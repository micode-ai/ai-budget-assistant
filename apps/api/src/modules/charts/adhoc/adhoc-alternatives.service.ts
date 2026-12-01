import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { CacheService } from '../../../common/cache/cache.service';
import { PrismaService } from '../../../database/prisma.service';
import type { AdhocChartSpec, Alt } from './adhoc-chart.types';

/** How long an alternative button under a bot chart stays usable. */
export const ADHOC_ALT_TTL_SEC = 24 * 60 * 60;

const ID_LENGTH = 16;
const ID_PATTERN = /^[0-9a-f]{16}$/;

const altKey = (id: string): string => `chart-alt:${id}`;

interface StoredAlternative {
  userId: string;
  accountId: string;
  spec: AdhocChartSpec;
}

/**
 * The redraw behind a bot chart's "Show as category «X»" button. A callback carries only a
 * short id (Telegram caps callback data at 64 bytes); the spec it redraws lives in Redis under
 * `chart-alt:{id}` for 24 h, with `subjectKind` already forced to the alternative's kind (the
 * subject word stays the user's own).
 */
@Injectable()
export class AdhocAlternativesService {
  constructor(
    private readonly cache: CacheService,
    private readonly prisma: PrismaService
  ) {}

  /**
   * Stores the redraw of `spec` under the alternative interpretation; returns its 16-hex-char id.
   * The id is claimed with SET NX first, so a collision never overwrites another user's button;
   * one retry on a collision, then it throws (the caller drops that button). A Redis outage also
   * fails the claim, so no button is shown that could only ever answer "expired".
   */
  async store(userId: string, accountId: string, spec: AdhocChartSpec, alt: Alt): Promise<string> {
    const stored: StoredAlternative = {
      userId,
      accountId,
      // Only the kind is forced: the subject stays the user's own word, which the resolver matches
      // again under that kind (a merchant's display name is not its stored spelling). The button
      // label uses `alt.name`; an ambiguous redraw is answered by `adhocAltAmbiguous`.
      spec: { ...spec, subjectKind: alt.kind },
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      const id = randomUUID().replace(/-/g, '').slice(0, ID_LENGTH);
      if (await this.cache.setIfAbsent(altKey(id), ADHOC_ALT_TTL_SEC)) {
        await this.cache.set(altKey(id), stored, ADHOC_ALT_TTL_SEC);
        return id;
      }
    }
    throw new Error('could not claim a chart-alt id');
  }

  /**
   * The stored redraw, or null when the id expired, was stored for another user, or that user is
   * no longer a member of the stored account. The account is never taken from the callback: only
   * the stored one, and only after both checks.
   */
  async load(id: string, userId: string): Promise<{ accountId: string; spec: AdhocChartSpec } | null> {
    if (!ID_PATTERN.test(id)) return null;
    const stored = await this.cache.get<StoredAlternative>(altKey(id));
    // A claimed-but-not-yet-written id reads as the claim marker (1): treated as expired.
    if (!stored || typeof stored !== 'object' || stored.userId !== userId) return null;
    const member = await this.prisma.accountMember.findUnique({
      where: { accountId_userId: { accountId: stored.accountId, userId } },
      select: { id: true },
    });
    if (!member) return null;
    return { accountId: stored.accountId, spec: stored.spec };
  }
}
