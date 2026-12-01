import { ChartContext, IncomeVsExpenseData } from '../chart-types';
export declare function signedAmount(n: number, f: (v: number) => string): string;
export declare function buildIncomeVsExpenseSvg(data: IncomeVsExpenseData, ctx: ChartContext): string;
