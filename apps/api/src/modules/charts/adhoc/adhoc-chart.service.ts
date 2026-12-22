import { runRedacted } from '../../../common/privacy/privacy-context';
import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';
import { BudgetsService } from '../../budgets/budgets.service';
import { ChartRenderService } from '../chart-render.service';
import { money, validCustom } from '../charts.service';
import { chartLabel, ChartLabelKey } from '../chart-labels';
import { periodTitle, slotsOf, todayKey, weekdayLabels } from '../chart-period.util';
import { buildAdhocSvg } from '../templates/adhoc';
import type { ChartRefusal } from '../chart-types';
import { ChartSubjectResolver } from './chart-subject.resolver';
import { AdhocLoaderService } from './adhoc-loader.service';
import { adhocWindow } from './adhoc-spec.util';
import { aggregateAdhoc } from './adhoc-aggregation.util';
import {
  ADHOC_ROW_CAP,
  AdhocChartSpec,
  AdhocForm,
  AdhocOutcome,
  AdhocSeries,
  Alt,
  ResolvedSubject,
} from './adhoc-chart.types';

const CACHE_TTL_SEC = 600;
const RATE_WINDOW_MS = 600_000;
const RATE_MAX = 10;
const CAPTION_MAX = 200;
/** `all_time` is loaded from here; the chart window then starts at the earliest row found. */
const ALL_TIME_FROM = '2000-01-01';

const FREE_GROUPINGS: AdhocChartSpec['groupBy'][] = ['category', 'subcategory'];
const FREE_PERIODS: AdhocChartSpec['period'][] = ['this_week', 'this_month'];
const TIME_GROUPINGS: AdhocChartSpec['groupBy'][] = ['day', 'week', 'month'];
/** Groupings that name no encrypted field, so a tier-1 account may chart them (without a subject). */
const PLAIN_GROUPINGS: AdhocChartSpec['groupBy'][] = [...TIME_GROUPINGS, 'weekday', 'member'];
const SHARED_ACCOUNT_TYPES = new Set(['shared', 'business', 'trip']);

type MemberRow = { userId: string; user?: { name?: string | null } | null };

const SUBJECT_KEY = {
  project: 'adhocSubjectProject',
  category: 'adhocSubjectCategory',
  tag: 'adhocSubjectTag',
  merchant: 'adhocSubjectMerchant',
  text: 'adhocSubjectText',
} as const;

type Refused = Exclude<AdhocOutcome, { ok: true }>;
type Named = Exclude<ResolvedSubject, { kind: 'none' | 'ambiguous' }>;
/** `alternatives` are the series' other readings of the subject (bot buttons redraw under them). */
type PngOutcome = { ok: true; png: Buffer; caption: string; alternatives: Alt[] } | Refused;

interface Prepared {
  key: string;
  currency: string;
  lang: string;
  timezone: string;
  resolved: Exclude<ResolvedSubject, { kind: 'ambiguous' }>;
  /** The request already paid its one rate-limit hit (for the semantic-subject model call). */
  hitTaken: boolean;
  /** The account's members; loaded only for a `member` grouping. */
  members: MemberRow[];
}

const refuse = (refusal: ChartRefusal): { ok: false; refusal: ChartRefusal } => ({
  ok: false,
  refusal,
});

/** The free tier: an expense chart of the whole account or one category, by (sub)category, this week or month. */
export function isFreeSpec(spec: AdhocChartSpec, resolved: ResolvedSubject): boolean {
  return (
    spec.measure === 'expense' &&
    (resolved.kind === 'none' || resolved.kind === 'category') &&
    FREE_GROUPINGS.includes(spec.groupBy) &&
    FREE_PERIODS.includes(spec.period)
  );
}

/** Everything about the spec that can already rule out the free tier before the subject is resolved. */
function freeBeforeResolve(spec: AdhocChartSpec): boolean {
  const kindMayBeFree =
    spec.subjectKind === 'auto' || spec.subjectKind === 'category' || !spec.subject;
  return (
    spec.measure === 'expense' &&
    kindMayBeFree &&
    FREE_GROUPINGS.includes(spec.groupBy) &&
    FREE_PERIODS.includes(spec.period)
  );
}

/** The subject's identity in the cache key: ids for named levels, normalised text for a text search. */
function subjectIdentity(resolved: Exclude<ResolvedSubject, { kind: 'ambiguous' }>): unknown {
  switch (resolved.kind) {
    case 'none':
      return null;
    case 'project':
    case 'tag':
      return [resolved.kind, resolved.id];
    case 'category':
      return ['category', [...resolved.ids].sort()];
    case 'merchant':
      return ['merchant', [...resolved.keys].sort()];
    case 'text':
      return ['text', resolved.text];
  }
}

/**
 * The single entry point for ad-hoc charts (chat tool, bots, share endpoint). Mirrors
 * `ChartsService.getChart`: tier pre-check -> custom-period validation -> encryption -> resolve ->
 * tier (needs the resolved kind) -> cache -> rate limit -> load -> aggregate. Cache hits are free
 * (a PNG rendered from a cached series too); every computation costs one hit on the shared
 * `chart-rl:{userId}` window, failing closed when Redis cannot count. Clarifications and refusals
 * decided before the cache never touch the limiter; a result that needed a computation counts one hit even when it comes
 * out empty (`no_data`), because the load (and, for a text subject, a model call) was paid for.
 * The one exception to "before the cache is free": a semantic-subject model call in resolve takes
 * the request's one hit when it happens, and the computation then takes no second hit.
 * Membership is enforced by the callers; every query here is scoped to `accountId`.
 */
@Injectable()
export class AdhocChartService {
  private readonly logger = new Logger(AdhocChartService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionsService,
    private readonly cache: CacheService,
    private readonly budgets: BudgetsService,
    private readonly renderer: ChartRenderService,
    private readonly resolver: ChartSubjectResolver,
    private readonly loader: AdhocLoaderService
  ) {}

  async getSeries(userId: string, accountId: string, spec: AdhocChartSpec): Promise<AdhocOutcome> {
    const prep = await this.prepare(userId, accountId, spec);
    if ('ok' in prep) return prep;

    const cached = await this.readSeries(prep.key);
    if (cached) return { ok: true, series: cached };

    if (!prep.hitTaken && !(await this.takeRateHit(userId))) return refuse('rate_limited');
    return runRedacted(() => this.compute(accountId, spec, prep));
  }

  async getPng(userId: string, accountId: string, spec: AdhocChartSpec): Promise<PngOutcome> {
    const prep = await this.prepare(userId, accountId, spec);
    if ('ok' in prep) return prep;

    const pngKey = `${prep.key}:png`;
    const hitPng = await this.cache.get<string>(pngKey);
    if (hitPng) {
      try {
        const parsed = JSON.parse(hitPng) as { png: string; caption: string; alternatives?: Alt[] };
        // An entry written before alternatives were cached falls back to the cached series.
        const alternatives =
          parsed.alternatives ?? (await this.readSeries(prep.key))?.alternatives ?? [];
        return {
          ok: true,
          png: Buffer.from(parsed.png, 'base64'),
          caption: parsed.caption,
          alternatives,
        };
      } catch {
        this.logger.warn(`Discarding unreadable adhoc chart PNG cache entry ${pngKey}`);
      }
    }

    // A cached series renders for free (cache hits are free, rendering is cheap): the bot path
    // computes with getSeries, then renders here, and must not pay twice or refuse after the reply
    // promised an image. Only a computation takes the one hit.
    let series = await this.readSeries(prep.key);
    if (!series) {
      if (!prep.hitTaken && !(await this.takeRateHit(userId))) return refuse('rate_limited');
      const computed = await runRedacted(() => this.compute(accountId, spec, prep));
      if (!computed.ok) return computed;
      series = computed.series;
    }

    const svg = buildAdhocSvg(series, {
      lang: prep.lang,
      currency: prep.currency,
      locale: prep.lang,
      fxApproximate: series.fxApproximate,
    });
    const png = await this.renderer.renderPng(svg);
    const caption = this.captionFor(series, prep.lang);
    await this.cache.set(
      pngKey,
      JSON.stringify({ png: png.toString('base64'), caption, alternatives: series.alternatives }),
      CACHE_TTL_SEC
    );
    return { ok: true, png, caption, alternatives: series.alternatives };
  }

  /** Every gate that runs before the cache, plus the cache key. Returns a refusal/clarification or the context. */
  private async prepare(
    userId: string,
    accountId: string,
    spec: AdhocChartSpec
  ): Promise<Prepared | Refused> {
    const sub = await this.subscriptions.getOrCreateSubscription(userId);
    const isPro = sub.tier === 'pro' || sub.tier === 'business';
    if (!isPro && !freeBeforeResolve(spec)) return refuse('tier_required');
    if (spec.period === 'custom' && !validCustom(spec)) return refuse('invalid_period');

    const [user, account] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { currencyCode: true, language: true, timezone: true },
      }),
      this.prisma.account.findFirst({
        where: { id: accountId },
        select: { encryptionTier: true, type: true },
      }),
    ]);
    if (!user || !account) return refuse('no_data');

    if (account.encryptionTier >= 2) return refuse('encrypted_full');
    if (
      account.encryptionTier === 1 &&
      !(!spec.subject && PLAIN_GROUPINGS.includes(spec.groupBy))
    ) {
      return refuse('encrypted_names');
    }

    // A one-bar member chart says nothing: refuse before the resolver, the cache and the limiter.
    let members: MemberRow[] = [];
    if (spec.groupBy === 'member') {
      members = await this.prisma.accountMember.findMany({
        where: { accountId },
        select: { userId: true, user: { select: { name: true } } },
      });
      if (!SHARED_ACCOUNT_TYPES.has(account.type) || members.length < 2) {
        return refuse('not_shared');
      }
    }

    // The semantic-subject model call (a semantic-cache miss only) is metered when it happens: it
    // takes the request's one hit, and the computation below does not take a second.
    let hitTaken = false;
    const resolved = await this.resolver.resolve(
      accountId,
      spec.measure,
      spec.subject,
      spec.subjectKind,
      {
        beforeModelCall: async () => {
          hitTaken = true;
          return this.takeRateHit(userId);
        },
      }
    );
    if (resolved.kind === 'rate_limited') return refuse('rate_limited');
    if (resolved.kind === 'ambiguous') {
      return { ok: false, needsClarification: true, names: resolved.names };
    }
    if (!isPro && !isFreeSpec(spec, resolved)) return refuse('tier_required');
    // Income has no merchant: nothing to count, and not worth a rate-limit hit.
    if (spec.measure === 'income' && resolved.kind === 'merchant') return refuse('no_data');

    const identity = {
      measure: spec.measure,
      subject: subjectIdentity(resolved),
      groupBy: spec.groupBy,
      form: spec.form,
      period: spec.period,
      ...(spec.period === 'custom' ? { startDate: spec.startDate, endDate: spec.endDate } : {}),
    };
    const hash = createHash('sha1').update(JSON.stringify(identity)).digest('hex');
    // Timezone is in the key: relative periods depend on it and shared-account members may differ.
    const tz = user.timezone.replace(/:/g, '_');
    return {
      key: `chart:${accountId}:${user.currencyCode}:${user.language}:${tz}:adhoc:${hash}`,
      currency: user.currencyCode,
      lang: user.language,
      timezone: user.timezone,
      resolved,
      hitTaken,
      members,
    };
  }

  private async readSeries(key: string): Promise<AdhocSeries | null> {
    const hit = await this.cache.get<string>(key);
    if (!hit) return null;
    try {
      return JSON.parse(hit) as AdhocSeries;
    } catch {
      this.logger.warn(`Discarding unreadable adhoc chart cache entry ${key}`);
      return null;
    }
  }

  /** Fail closed: if Redis is down we cannot count, so treat as rate limited. */
  private async takeRateHit(userId: string): Promise<boolean> {
    try {
      const hits = await this.cache.incrementWindow(`chart-rl:${userId}`, RATE_WINDOW_MS);
      return hits <= RATE_MAX;
    } catch (e) {
      this.logger.warn(`Chart rate limiter unavailable, refusing: ${(e as Error).message}`);
      return false;
    }
  }

  private async compute(
    accountId: string,
    spec: AdhocChartSpec,
    prep: Prepared
  ): Promise<Exclude<AdhocOutcome, { needsClarification: true }>> {
    const { currency, lang, timezone, resolved, members } = prep;
    const now = new Date();
    const today = todayKey(now, timezone);
    const anchor = await this.budgets.getAccountAnchorDay(accountId);
    const base = {
      accountId,
      currency,
      measure: spec.measure,
      subject: resolved,
      groupBy: spec.groupBy,
    };

    let window: ReturnType<typeof adhocWindow>;
    let loaded;
    if (spec.period === 'all_time') {
      // The window depends on the earliest row, so read wide first and narrow the window after.
      loaded = await this.loader.load({ ...base, from: ALL_TIME_FROM, to: today });
      if (!loaded.earliest) return refuse('no_data');
      window = adhocWindow(spec, now, timezone, anchor, loaded.earliest);
    } else {
      window = adhocWindow(spec, now, timezone, anchor, null);
      loaded = await this.loader.load({ ...base, from: window.from, to: window.to });
    }

    const categories = await this.loadCategoryIndex(accountId);
    const unnamed = chartLabel(lang, 'unnamed');
    // Same rule as ChartDataService.memberSplit: a current member with a blank name gets a neutral
    // fallback; a non-member or missing payer is undefined (-> the one "Former member" row).
    const memberNames = new Map(
      members.map((m) => [
        m.userId,
        String(m.user?.name ?? '').trim() || chartLabel(lang, 'unnamedDebt'),
      ])
    );
    const agg = aggregateAdhoc({
      loaded,
      // A time grouping uses the window's bucket: adhocWindow coarsens one with too many slots.
      groupBy: TIME_GROUPINGS.includes(spec.groupBy) ? window.bucket : spec.groupBy,
      slots: slotsOf(lang, window),
      monthSlots: slotsOf(lang, { from: window.from, to: window.to, bucket: 'month' }),
      today,
      from: window.from,
      to: window.to,
      weekdayLabels: weekdayLabels(lang),
      memberName: (id) => (id === null ? undefined : memberNames.get(id)),
      formerMemberLabel: chartLabel(lang, 'unnamedMember'),
      unnamedLabel: spec.groupBy === 'item' ? chartLabel(lang, 'unnamedItem') : unnamed,
      parentOf: (id) => categories.get(id)?.parentId ?? null,
      categoryName: (id) => (id === null ? unnamed : (categories.get(id)?.name ?? unnamed)),
      otherLabel: chartLabel(lang, 'other'),
    });
    if (agg.rows.length === 0 || agg.total <= 0) return refuse('no_data');

    let appliedForm: AdhocForm = spec.form;
    if (
      appliedForm === 'pie' &&
      (agg.rows.length === 1 || TIME_GROUPINGS.includes(agg.appliedGroupBy))
    ) {
      appliedForm = 'bar';
    }

    const named = resolved.kind === 'none' ? null : (resolved as Named);
    const subjectLabel = named
      ? chartLabel(lang, SUBJECT_KEY[named.kind], { name: named.name })
      : chartLabel(lang, spec.measure === 'income' ? 'adhocAllIncome' : 'adhocAll');
    const by = chartLabel(lang, `adhocBy_${agg.appliedGroupBy}` as ChartLabelKey);
    const period = periodTitle(lang, spec.period, window.from, window.to, today);

    const series: AdhocSeries = {
      measure: spec.measure,
      form: spec.form,
      appliedForm,
      appliedGroupBy: agg.appliedGroupBy,
      title: `${subjectLabel} · ${by} · ${period}`,
      subjectLabel: named ? named.name : null,
      subjectKind: named ? named.kind : null,
      total: agg.total,
      currency,
      rows: agg.rows,
      fxApproximate: loaded.fxApproximate,
      truncated: loaded.truncated,
      truncatedLimit: loaded.truncatedLimit,
      noMerchantAmount: agg.noMerchantAmount,
      refundsNotNetted: agg.refundsNotNetted,
      matchedCount: loaded.matchedCount,
      startDate: window.from,
      endDate: window.to,
      alternatives: named && 'alternatives' in named ? named.alternatives : [],
      ...(agg.other ? { other: agg.other } : {}),
    };
    await this.cache.set(prep.key, JSON.stringify(series), CACHE_TTL_SEC);
    return { ok: true, series };
  }

  /** `title · total`, then the match count and the truncation note when present; at most 200 chars. */
  private captionFor(series: AdhocSeries, lang: string): string {
    const parts = [`${series.title} · ${money(series.total, series.currency, lang)}`];
    if (series.matchedCount !== null) {
      parts.push(chartLabel(lang, 'adhocMatched', { n: String(series.matchedCount) }));
    }
    if (series.truncated) {
      // A series cached before `truncatedLimit` existed falls back to the row cap.
      const n = series.truncatedLimit ?? ADHOC_ROW_CAP;
      parts.push(chartLabel(lang, 'adhocTruncated', { n: String(n) }));
    }
    if (series.refundsNotNetted) parts.push(chartLabel(lang, 'adhocRefundsNotNetted'));
    // Cut by code points so an emoji at the boundary is never split into a lone surrogate.
    return Array.from(parts.join(' · ')).slice(0, CAPTION_MAX).join('');
  }

  /** Same query as `ChartDataService.loadCategoryIndex`: every category of the account, deleted ones too. */
  private async loadCategoryIndex(
    accountId: string
  ): Promise<Map<string, { name: string; parentId: string | null }>> {
    const cats: { id: string; name: string; parentId: string | null }[] =
      await this.prisma.category.findMany({
        where: { accountId },
        select: { id: true, name: true, parentId: true },
      });
    return new Map(cats.map((c) => [c.id, { name: c.name, parentId: c.parentId ?? null }]));
  }
}
