export interface DigestInputs {
    currency: string;
    weekTotal: number;
    priorWeekTotals: number[];
    categoryWeek: {
        name: string;
        total: number;
    }[];
    categoryUsual: {
        name: string;
        total: number;
    }[];
    safeToSpendToday: number | null;
    daysToIncome: number | null;
    shieldItem: {
        name: string;
        monthlyChangePct: number;
    } | null;
    restockNames: string[];
    realChangePct: number | null;
}
export interface DigestFacts {
    currency: string;
    weekTotal: number;
    usualWeek: number | null;
    changePct: number | null;
    topRise: {
        category: string;
        changePct: number;
    } | null;
    safeToSpendToday: number | null;
    daysToIncome: number | null;
    shieldItem: {
        name: string;
        monthlyChangePct: number;
    } | null;
    restock: string[];
    realChangePct: number | null;
}
export declare function assembleDigestFacts(i: DigestInputs): DigestFacts | null;
