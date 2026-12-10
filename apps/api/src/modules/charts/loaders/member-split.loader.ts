import { topWithOther, totalsByMember } from '../chart-aggregation.util';
import { chartLabel } from '../chart-labels';
import { periodTitle, resolveWindow, todayKey } from '../chart-period.util';
import type {
  ChartLoader,
  ChartLoadInput,
  ChartLoadResult,
  ChartLoaderContext,
} from './chart-loader';
import { round2 } from './chart-loader';

const SHARED_ACCOUNT_TYPES = new Set(['shared', 'business', 'trip']);

export const memberSplitLoader: ChartLoader = {
  type: 'member_split',
  namesEncrypted: false,
  /**
   * Spend per member for the chosen period. Only shared / business / trip accounts with at least two
   * members; anything else is `not_shared` (a one-bar chart says nothing). The payer is `paidByUserId ?? userId`; a refund nets against its original expense's payer.
   */
  async load(ctx: ChartLoaderContext, i: ChartLoadInput): Promise<ChartLoadResult> {
    const [account, members] = await Promise.all([
      ctx.prisma.account.findUnique({ where: { id: i.accountId }, select: { type: true } }),
      ctx.prisma.accountMember.findMany({
        where: { accountId: i.accountId },
        select: { userId: true, user: { select: { name: true } } },
      }),
    ]);
    const type = (account as any)?.type as string | undefined;
    if (!type || !SHARED_ACCOUNT_TYPES.has(type) || (members as any[]).length < 2) {
      return { refusal: 'not_shared' };
    }

    const anchor = await ctx.budgets.getAccountAnchorDay(i.accountId);
    const now = new Date();
    const w = resolveWindow(i.req, now, i.timezone, anchor);
    const today = todayKey(now, i.timezone);
    const end = today >= w.from && today < w.to ? today : w.to;
    const cur = await ctx.loadRange(i.accountId, i.currency, w.from, end, false, true);
    if (cur.empty) return { refusal: 'no_data' };

    // Departed members and rows with no payer share ONE "Former member" bar; a current member with a
    // blank name gets a neutral fallback, never the former-member label.
    const memberIds = new Set((members as any[]).map((mb) => mb.userId as string));
    const names = new Map(
      (members as any[]).map((mb) => [
        mb.userId as string,
        String(mb.user?.name ?? '').trim() || chartLabel(i.lang, 'unnamedDebt'),
      ])
    );
    const totals = new Map<string | null, number>();
    for (const [id, v] of totalsByMember(cur.rows, cur.refunds)) {
      const key = id !== null && memberIds.has(id) ? id : null;
      totals.set(key, round2((totals.get(key) ?? 0) + v));
    }
    const rows = topWithOther(
      totals,
      (id) => (id !== null ? names.get(id) : undefined) ?? chartLabel(i.lang, 'unnamedMember'),
      chartLabel(i.lang, 'other'),
      6
    );
    // Netted sum of ALL members, clamped once at 0 (topWithOther's contract), not the drawn rows' sum.
    let netTotal = 0;
    for (const v of totals.values()) netTotal += v;
    const total = Math.max(0, round2(netTotal));
    if (rows.length === 0 || total <= 0) return { refusal: 'no_data' };
    return {
      data: {
        kind: 'member_split',
        title: periodTitle(i.lang, i.req.period, w.from, w.to, today),
        total,
        rows,
      },
      fxApproximate: cur.fxApproximate,
    };
  },
};
