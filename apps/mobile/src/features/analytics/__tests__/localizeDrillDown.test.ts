import type { DrillDownResponse } from '@budget/shared-types';
import { localizeDrillDownResponse } from '../localizeDrillDown';

const t = (key: string, opts?: Record<string, unknown>) =>
  key === 'drillDown.weeklySpending'
    ? `Wydatki: ${opts?.month}`
    : key === 'drillDown.weekLabel'
      ? `Tydzień ${opts?.n}`
      : key;

function monthResponse(monthId: string | undefined): DrillDownResponse {
  return {
    chart: {
      chartType: 'bar',
      title: 'December Spending',
      data: [{ label: 'Week 2', value: 486.2, id: '2' }],
      drillDown: { enabled: true, currentLevel: 'month', nextLevel: 'week' },
    },
    breadcrumb: [
      { level: 'year', label: '2026' },
      { level: 'month', label: 'grudnia', id: monthId },
    ],
  } as DrillDownResponse;
}

describe('localizeDrillDownResponse', () => {
  it('names the month in the title when the breadcrumb carries the month id', () => {
    const out = localizeDrillDownResponse(monthResponse('2026-12'), t, 'pl-PL');
    expect(out.chart.title).toBe('Wydatki: grudzień');
  });

  it('falls back to the server month label when the id is missing (a day opened from the month calendar)', () => {
    const out = localizeDrillDownResponse(monthResponse(undefined), t, 'pl-PL');
    expect(out.chart.title).toBe('Wydatki: grudnia');
    expect(out.chart.title).not.toBe('Wydatki: ');
  });

  it('translates the server week bar labels', () => {
    const out = localizeDrillDownResponse(monthResponse('2026-12'), t, 'pl-PL');
    expect(out.chart.data[0].label).toBe('Tydzień 2');
    expect(out.chart.data[0].value).toBe(486.2);
  });

  it('leaves non-week bars alone at other levels', () => {
    const res = {
      chart: {
        chartType: 'bar',
        title: 'Daily Spending',
        data: [{ label: 'sob.', value: 10, id: '2026-12-12' }],
        drillDown: { enabled: true, currentLevel: 'week', nextLevel: 'day' },
      },
      breadcrumb: [],
    } as unknown as DrillDownResponse;
    expect(localizeDrillDownResponse(res, t, 'pl-PL').chart.data[0].label).toBe('sob.');
  });
});
