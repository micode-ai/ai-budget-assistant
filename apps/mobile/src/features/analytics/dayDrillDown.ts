/**
 * Drill-down params for one calendar day tapped on the month calendar (ABA-961). The
 * drill-down opens straight at the DAY level — that day's transactions — rather than the
 * month level narrowed to the day, which showed one weekly bar and took two more taps
 * (bar → week → day) to reach the list. Strings, as `useLocalSearchParams` and
 * `DrillDownView`'s `initial` prop expect.
 */
export function dayDrillDownParams(dayKey: string, currencyCode: string) {
  const [y, m, d] = dayKey.split('-').map(Number);
  return {
    startDate: new Date(y, m - 1, d, 0, 0, 0, 0).toISOString(),
    endDate: new Date(y, m - 1, d, 23, 59, 59, 999).toISOString(),
    currencyCode,
    level: 'day',
  };
}
