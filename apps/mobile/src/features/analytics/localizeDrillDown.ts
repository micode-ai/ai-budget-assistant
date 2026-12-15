import type { DrillDownResponse } from '@budget/shared-types';

type Translate = (key: string, options?: Record<string, unknown>) => string;

function monthName(id: string, locale: string): string {
  const [year, month] = id.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date(year, month - 1));
}

/**
 * Replaces the server's English chart title, week bar labels and breadcrumb labels with the
 * user's language. Pure, so the drill-down hook and its tests share one implementation.
 *
 * A month opened directly (the month calendar's day tap) used to arrive with no month id in
 * the breadcrumb, which left the title as "Wydatki: " with the month missing; the server
 * label is the fallback for that case, and the week bars ("Week 2") are localized here too.
 */
export function localizeDrillDownResponse(response: DrillDownResponse, t: Translate, locale: string): DrillDownResponse {
  const level = response.chart.drillDown?.currentLevel;
  let title = response.chart.title;
  let data = response.chart.data;

  if (level === 'year') {
    title = t('drillDown.monthlySpending');
  } else if (level === 'month') {
    const monthCrumb = response.breadcrumb[1];
    const month = monthCrumb?.id ? monthName(monthCrumb.id, locale) : (monthCrumb?.label ?? '');
    title = t('drillDown.weeklySpending', { month });
    data = data.map((point) =>
      point.id && /^\d+$/.test(point.id) ? { ...point, label: t('drillDown.weekLabel', { n: point.id }) } : point,
    );
  } else if (level === 'week') {
    title = t('drillDown.dailySpending');
  } else if (level === 'day') {
    title = t('drillDown.transactions');
  }

  const breadcrumb = response.breadcrumb.map((item) => {
    if (item.level === 'month' && item.id) {
      return { ...item, label: monthName(item.id, locale) };
    }
    if (item.level === 'week' && item.id) {
      return { ...item, label: t('drillDown.weekLabel', { n: item.id }) };
    }
    if (item.level === 'day' && item.id) {
      return {
        ...item,
        label: new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(new Date(item.id)),
      };
    }
    return item;
  });

  return { ...response, chart: { ...response.chart, title, data }, breadcrumb };
}
