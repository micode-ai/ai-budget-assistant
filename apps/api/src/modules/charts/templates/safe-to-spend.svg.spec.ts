import { ChartContext, SafeToSpendData } from '../chart-types';
import { buildSafeToSpendSvg } from './safe-to-spend.svg';
import { formatAmount } from './theme';

const ctx: ChartContext = { lang: 'pl', currency: 'PLN', locale: 'pl-PL', fxApproximate: false };
const data: SafeToSpendData = {
  kind: 'safe_to_spend',
  wallet: 5000,
  obligations: 1800,
  expectedIncome: 2500,
  spendable: 5700,
  perDay: 190,
  daysLeft: 30,
};

describe('buildSafeToSpendSvg', () => {
  it('draws four waterfall bars in order', () => {
    const svg = buildSafeToSpendSvg(data, ctx);
    const kinds = [...svg.matchAll(/<rect data-bar="(\w+)"/g)].map((m) => m[1]);
    expect(kinds).toEqual(['wallet', 'obligations', 'income', 'spendable']);
  });

  it('headline is perDay and sub-line has daysLeft', () => {
    const svg = buildSafeToSpendSvg(data, ctx);
    expect(svg).toContain(formatAmount(190, 'PLN', 'pl-PL'));
    expect(svg).toContain('zostało 30 dni');
  });

  it('no negative geometry for negative spendable', () => {
    const svg = buildSafeToSpendSvg({ ...data, spendable: -300, perDay: 0 }, ctx);
    expect(svg).not.toMatch(/(width|height)="-/);
    expect(svg).not.toMatch(/NaN|Infinity/);
  });
});
