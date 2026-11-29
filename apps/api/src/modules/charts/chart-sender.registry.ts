import { Injectable } from '@nestjs/common';
import { createBotT, sharedMessages } from '../../common/bot-i18n/shared-messages';
import type { ChartRequest } from './chart-types';

export type ChartChannel = 'telegram' | 'whatsapp' | 'slack';

/** `id` is `<typeIdx>:<periodIdx>`; a channel wraps it in its own callback syntax (Telegram `st:`, WhatsApp `--`). */
export interface ChartPickerButton {
  id: string;
  label: string;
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
] as const;

export const PICKER_PERIODS = [
  { period: 'this_week', key: 'chartPeriodWeek' },
  { period: 'this_month', key: 'chartPeriodMonth' },
  { period: 'last_month', key: 'chartPeriodLastMonth' },
  { period: 'last_3_months', key: 'chartPeriod3Months' },
] as const;

const t = createBotT(sharedMessages, { markup: 'html' });

/**
 * Rows 1-2: the seven chart types, 4 + 3 (Pro ones get a lock for free users — a tap still
 * reaches `ChartsService`, which owns enforcement). Row 3: the four preset
 * periods. The current selection is prefixed with a check mark. Each button
 * carries the full target state, so the picker needs no server-side state.
 */
export function pickerButtons(
  lang: string,
  current: ChartRequest,
  tier: 'free' | 'pro' | 'business'
): ChartPickerButton[][] {
  const periodIdx = Math.max(
    0,
    PICKER_PERIODS.findIndex((p) => p.period === current.period)
  );
  const typeIdx = Math.max(
    0,
    PICKER_TYPES.findIndex((x) => x.type === current.type)
  );
  const typeButtons = PICKER_TYPES.map((x, i) => {
    const locked = x.pro && tier === 'free';
    const label = `${i === typeIdx ? '✓ ' : ''}${locked ? '🔒 ' : ''}${t(x.key, lang)}`;
    return { id: `${i}:${periodIdx}`, label };
  });
  const row2 = PICKER_PERIODS.map((p, i) => ({
    id: `${typeIdx}:${i}`,
    label: `${p.period === current.period ? '✓ ' : ''}${t(p.key, lang)}`,
  }));
  return [typeButtons.slice(0, 4), typeButtons.slice(4), row2];
}
