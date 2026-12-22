import { runRedacted } from '../../common/privacy/privacy-context';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { toIntlLocale } from '../../common/utils/app-locale';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { ChartDataService } from './chart-data.service';
import { ChartRenderService } from './chart-render.service';
import { buildChartSvg } from './templates';
import { chartLabel, chartNetPeriod } from './chart-labels';
import { signedAmount } from './templates/income-vs-expense.svg';
import type { ChartData, ChartRefusal, ChartRequest, ChartType } from './chart-types';

/** Minimum tier needed per chart. `business` counts as `pro`. */
const PERIOD_IGNORED: readonly string[] = [
  'month_vs_month',
  'safe_to_spend',
  'income_vs_expense',
  'category_trends',
  'upcoming_charges',
  'goals_debts',
];

/** Period part of the cache key: charts that ignore the period share one entry; the calendar maps other periods to this_month. */
export function cachePeriod(req: ChartRequest): string {
  if (PERIOD_IGNORED.includes(req.type)) return 'any';
  if (req.type === 'spending_calendar') return req.period === 'last_month' ? 'last_month' : 'this_month';
  return req.period;
}

export const CHART_TIER: Record<ChartType, 'free' | 'pro'> = {
  spending_period: 'free',
  month_vs_month: 'pro',
  by_category: 'free',
  budgets: 'pro',
  safe_to_spend: 'pro',
  income_vs_expense: 'pro',
  top_merchants: 'pro',
  spending_calendar: 'pro',
  category_trends: 'pro',
  upcoming_charges: 'pro',
  member_split: 'pro',
  goals_debts: 'pro',
};

export type ChartOutcome =
  | { ok: true; png: Buffer; caption: string }
  | { ok: false; refusal: ChartRefusal };

const CACHE_TTL_SEC = 600;
const RATE_WINDOW_MS = 600_000;
const RATE_MAX = 10;
const MAX_CUSTOM_DAYS = 731;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function parseDay(s: string | undefined): number | null {
  if (!s || !ISO_DAY.test(s)) return null;
  const t = Date.parse(`${s}T00:00:00.000Z`);
  if (Number.isNaN(t)) return null;
  return new Date(t).toISOString().slice(0, 10) === s ? t : null; // rejects 2026-02-30
}

export function validCustom(req: Pick<ChartRequest, 'startDate' | 'endDate'>): boolean {
  const a = parseDay(req.startDate);
  const b = parseDay(req.endDate);
  if (a === null || b === null || a > b) return false;
  return (b - a) / 86_400_000 + 1 <= MAX_CUSTOM_DAYS;
}

/** Whole-unit currency amount for captions. */
export function money(amount: number, currency: string, lang: string): string {
  try {
    return new Intl.NumberFormat(toIntlLocale(lang), {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${Math.round(amount)} ${currency}`;
  }
}

/** One short deterministic line: headline label + headline figure. */
function captionFor(data: ChartData, currency: string, lang: string): string {
  const m = (n: number) => money(n, currency, lang);
  switch (data.kind) {
    case 'spending_period':
    case 'by_category':
    case 'top_merchants':
    case 'spending_calendar':
    case 'member_split':
      return `${data.title} · ${m(data.total)}`;
    case 'month_vs_month':
      return `${data.currentLabel} · ${m(data.currentTotal)}`;
    case 'budgets':
      return chartLabel(lang, 'budgetsTitle');
    case 'income_vs_expense':
      return `${chartLabel(lang, 'incomeVsExpenseTitle')} · ${signedAmount(data.net, m)} · ${chartNetPeriod(lang, data.net >= 0, data.months.length)}`;
    case 'category_trends':
      return `${chartLabel(lang, 'trendsTitle')} · ${m(data.total)}`;
    case 'upcoming_charges':
      return `${chartLabel(lang, 'upcomingTitle')} · ${m(data.total)}`;
    case 'goals_debts':
      return chartLabel(lang, 'goalsDebtsTitle');
    case 'safe_to_spend':
      return `${chartLabel(lang, 'safeTitle')} · ${m(data.spendable)}`;
  }
}

@Injectable()
export class ChartsService {
  private readonly logger = new Logger(ChartsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionsService,
    private readonly cache: CacheService,
    private readonly chartData: ChartDataService,
    private readonly renderer: ChartRenderService
  ) {}

  /**
   * Order: tier -> custom-period validation -> cache -> rate limit -> data -> render.
   * Cache hits are free (no limiter increment). The cached value is JSON
   * `{ png: base64, caption }` so the caption is stored alongside the image.
   * Membership is enforced by the callers (bot link -> account); the account
   * lookup is still scoped by id.
   */
  async getChart(userId: string, accountId: string, req: ChartRequest): Promise<ChartOutcome> {
    const sub = await this.subscriptions.getOrCreateSubscription(userId);
    const isPro = sub.tier === 'pro' || sub.tier === 'business';
    if (!isPro && (CHART_TIER[req.type] === 'pro' || req.period === 'custom')) {
      return { ok: false, refusal: 'tier_required' };
    }
    if (req.period === 'custom' && !validCustom(req)) {
      return { ok: false, refusal: 'invalid_period' };
    }

    const [user, account] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { currencyCode: true, language: true, timezone: true },
      }),
      this.prisma.account.findFirst({ where: { id: accountId }, select: { encryptionTier: true } }),
    ]);
    if (!user || !account) return { ok: false, refusal: 'no_data' };

    const currency = user.currencyCode;
    const lang = user.language;
    // Timezone is in the key: relative periods depend on it and shared-account members may differ.
    const tz = user.timezone.replace(/:/g, '_');
    const keyPeriod = cachePeriod(req);
    const key =
      `chart:${accountId}:${currency}:${lang}:${tz}:${req.type}:${keyPeriod}` +
      (keyPeriod === 'custom' ? `:${req.startDate}:${req.endDate}` : '');

    const hit = await this.cache.get<string>(key);
    if (hit) {
      try {
        const parsed = JSON.parse(hit) as { png: string; caption: string };
        return { ok: true, png: Buffer.from(parsed.png, 'base64'), caption: parsed.caption };
      } catch {
        this.logger.warn(`Discarding unreadable chart cache entry ${key}`);
      }
    }

    // Fail closed: if Redis is down we cannot count, so treat as rate limited.
    try {
      const hits = await this.cache.incrementWindow(`chart-rl:${userId}`, RATE_WINDOW_MS);
      if (hits > RATE_MAX) return { ok: false, refusal: 'rate_limited' };
    } catch (e) {
      this.logger.warn(`Chart rate limiter unavailable, refusing: ${(e as Error).message}`);
      return { ok: false, refusal: 'rate_limited' };
    }

    const loaded = await runRedacted(() =>
      this.chartData.load({
        accountId,
        userId,
        currency,
        lang,
        timezone: user.timezone,
        encryptionTier: account.encryptionTier,
        req,
      }),
    );
    if ('refusal' in loaded) return { ok: false, refusal: loaded.refusal };

    const svg = buildChartSvg(loaded.data, {
      lang,
      currency,
      locale: lang,
      fxApproximate: loaded.fxApproximate,
    });
    const png = await this.renderer.renderPng(svg);
    const caption = captionFor(loaded.data, currency, lang).slice(0, 200);
    await this.cache.set(
      key,
      JSON.stringify({ png: png.toString('base64'), caption }),
      CACHE_TTL_SEC
    );
    return { ok: true, png, caption };
  }
}
