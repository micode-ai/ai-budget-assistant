import { Injectable } from '@nestjs/common';
import { createBotT, sharedMessages } from '../../common/bot-i18n/shared-messages';
import type { ChartRequest } from './chart-types';

export type ChartChannel = 'telegram' | 'whatsapp' | 'slack';

/** `id` is `<typeIdx>:<periodIdx>`; a channel wraps it in its own callback syntax (Telegram `st:`, WhatsApp `--`). */
export interface ChartPickerButton {
  /**
   * A type or period button is `<typeIdx>:<periodIdx>`; a group button is
   * `g<groupIdx>:<typeIdx>:<periodIdx>` (the current chart rides along so a group
   * switch keeps it). Each channel wraps the id in its own callback syntax.
   */
  id: string;
  label: string;
  /**
   * `alt`: an ad-hoc chart's "Show as category «X»" button; `id` is the short id of the stored
   * redraw (`AdhocAlternativesService`), wrapped as `cha:` / `cha--` / `cha_` per channel.
   */
  kind?: 'type' | 'group' | 'period' | 'alt';
  /** Group buttons only: this is the group currently shown. */
  selected?: boolean;
  /** Alt buttons only: the parts of a short title (`«name» (kind)`) for channels with tight limits. */
  short?: { name: string; kind: string };
}

/** True for an ad-hoc alternative button (its id is a stored-redraw id, not a picker index). */
export function isAltButton(b: ChartPickerButton): boolean {
  return b.kind === 'alt';
}

/** Shortens a button label to `max` characters, ending in "…" when cut. */
export function fitButtonLabel(label: string, max: number): string {
  const chars = Array.from(label);
  return chars.length <= max ? label : `${chars.slice(0, max - 1).join('')}…`;
}

/** True for a group button id (`g<gi>:<ti>:<pi>`); type/period ids start with a digit. */
export function isGroupButtonId(id: string): boolean {
  return id.startsWith('g');
}

export interface ChartSender {
  readonly channel: ChartChannel;
  sendChart(
    target: string,
    png: Buffer,
    caption: string,
    buttons: ChartPickerButton[][],
    lang?: string
  ): Promise<void>;
  sendText(target: string, text: string): Promise<void>;
  /** Re-sends only the picker (group switch); channels that can edit in place do not implement it. */
  sendPicker?(
    target: string,
    buttons: ChartPickerButton[][],
    lang?: string,
    opts?: { typesOnly?: boolean }
  ): Promise<void>;
}

/**
 * Per-channel chart sender directory, mirroring `DigestChannelRegistry`: each
 * channel's sender registers itself from its own `onModuleInit`, so
 * `ChartsModule` never imports a bot module.
 */
@Injectable()
export class ChartSenderRegistry {
  private readonly senders = new Map<ChartChannel, ChartSender>();

  register(sender: ChartSender): void {
    this.senders.set(sender.channel, sender);
  }

  get(channel: ChartChannel): ChartSender | undefined {
    return this.senders.get(channel);
  }
}

/** Picker order is the callback index order — never reorder, only append (old picker messages carry the indexes). */
export const PICKER_TYPES = [
  { type: 'spending_period', key: 'chartTypeSpending', pro: false },
  { type: 'month_vs_month', key: 'chartTypeMonth', pro: true },
  { type: 'by_category', key: 'chartTypeCategory', pro: false },
  { type: 'budgets', key: 'chartTypeBudgets', pro: true },
  { type: 'safe_to_spend', key: 'chartTypeSafe', pro: true },
  { type: 'income_vs_expense', key: 'chartTypeIncomeExpense', pro: true },
  { type: 'top_merchants', key: 'chartTypeMerchants', pro: true },
  { type: 'spending_calendar', key: 'chartTypeCalendar', pro: true },
  { type: 'category_trends', key: 'chartTypeTrends', pro: true },
  { type: 'upcoming_charges', key: 'chartTypeUpcoming', pro: true },
  { type: 'member_split', key: 'chartTypeMembers', pro: true },
  { type: 'goals_debts', key: 'chartTypeGoalsDebts', pro: true },
] as const;

/** Picker groups; a group's order is its display order (not the callback index order of PICKER_TYPES). Append-only too: `sg:<gi>` is in old messages. */
export const PICKER_GROUPS = [
  {
    key: 'chartGroupSpending',
    types: ['spending_period', 'by_category', 'top_merchants', 'spending_calendar', 'category_trends'],
  },
  {
    key: 'chartGroupBudget',
    types: ['month_vs_month', 'income_vs_expense', 'budgets', 'safe_to_spend', 'upcoming_charges'],
  },
  { key: 'chartGroupFamily', types: ['member_split', 'goals_debts'] },
] as const;

/** Type index (PICKER_TYPES) -> group index (PICKER_GROUPS). */
export const PICKER_TYPE_GROUP: readonly number[] = PICKER_TYPES.map((x) =>
  PICKER_GROUPS.findIndex((g) => (g.types as readonly string[]).includes(x.type))
);

export const PICKER_PERIODS = [
  { period: 'this_week', key: 'chartPeriodWeek' },
  { period: 'this_month', key: 'chartPeriodMonth' },
  { period: 'last_month', key: 'chartPeriodLastMonth' },
  { period: 'last_3_months', key: 'chartPeriod3Months' },
] as const;

const t = createBotT(sharedMessages, { markup: 'html' });

/**
 * Row 1: the chart types of one group (the current chart's group, or `groupIdx`
 * when a group tap asks for another), at most 5. Row 2: the three group buttons.
 * Row 3: the four preset periods. Pro types get a lock for free users (a tap still
 * reaches `ChartsService`, which owns enforcement); the current selection is
 * prefixed with a check mark. Each button carries the full target state, so the
 * picker needs no server-side state.
 */
export function pickerButtons(
  lang: string,
  current: ChartRequest,
  tier: 'free' | 'pro' | 'business',
  groupIdx?: number
): ChartPickerButton[][] {
  const periodIdx = Math.max(
    0,
    PICKER_PERIODS.findIndex((p) => p.period === current.period)
  );
  const typeIdx = Math.max(
    0,
    PICKER_TYPES.findIndex((x) => x.type === current.type)
  );
  const shown =
    groupIdx !== undefined && PICKER_GROUPS[groupIdx] ? groupIdx : PICKER_TYPE_GROUP[typeIdx];
  const typeButtons: ChartPickerButton[] = PICKER_GROUPS[shown].types.map((type) => {
    const i = PICKER_TYPES.findIndex((x) => x.type === type);
    const locked = PICKER_TYPES[i].pro && tier === 'free';
    const label = `${i === typeIdx ? '✓ ' : ''}${locked ? '🔒 ' : ''}${t(PICKER_TYPES[i].key, lang)}`;
    return { id: `${i}:${periodIdx}`, label, kind: 'type' };
  });
  const groupButtons: ChartPickerButton[] = PICKER_GROUPS.map((g, gi) => ({
    id: `g${gi}:${typeIdx}:${periodIdx}`,
    label: `${gi === shown ? '✓ ' : ''}${t(g.key, lang)}`,
    kind: 'group',
    selected: gi === shown,
  }));
  const periodButtons: ChartPickerButton[] = PICKER_PERIODS.map((p, i) => ({
    id: `${typeIdx}:${i}`,
    label: `${p.period === current.period ? '✓ ' : ''}${t(p.key, lang)}`,
    kind: 'period',
  }));
  return [typeButtons, groupButtons, periodButtons];
}
