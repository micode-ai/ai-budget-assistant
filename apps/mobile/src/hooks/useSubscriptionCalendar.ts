import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { UserSubscription } from '@budget/shared-types';
import { addCycle, subtractCycle } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';

export interface SubCalendarDay {
  date: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  subscriptions: UserSubscription[];
}

export function getRenewalsInMonth(sub: UserSubscription, year: number, month: number): number[] {
  const monthStart = new Date(year, month - 1, 1);
  const monthEnd = new Date(year, month, 0, 23, 59, 59, 999);

  // Parse nextRenewalDate (ISO date string "YYYY-MM-DD")
  const parts = sub.nextRenewalDate.split('T')[0].split('-');
  let current = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const day = sub.renewalDay ?? current.getDate();

  // Step back until current <= monthEnd
  while (current > monthEnd) {
    current = subtractCycle(current, sub.billingCycle, day);
  }

  // Step forward until current >= monthStart
  while (current < monthStart) {
    current = addCycle(current, sub.billingCycle, day);
  }

  const days: number[] = [];
  // Guard against infinite loops for pathological dates
  let safety = 0;
  while (current <= monthEnd && safety < 10) {
    days.push(current.getDate());
    current = addCycle(current, sub.billingCycle, day);
    safety++;
  }

  return days;
}

export function useSubscriptionCalendar(
  subscriptions: UserSubscription[],
  selectedMonth: number,
  selectedYear: number,
) {
  const { i18n } = useTranslation();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const locale = useMemo(() => getIntlLocale(), [i18n.language]);

  const weekDayLabels = useMemo(() => {
    const labels: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(2026, 0, 5 + i); // Jan 5 2026 = Monday
      labels.push(d.toLocaleDateString(locale, { weekday: 'narrow' }));
    }
    return labels;
  }, [locale]);

  const monthLabel = useMemo(() => {
    const date = new Date(selectedYear, selectedMonth - 1, 1);
    const name = date.toLocaleDateString(locale, { month: 'long' });
    return `${name.charAt(0).toUpperCase() + name.slice(1)} ${selectedYear}`;
  }, [selectedMonth, selectedYear, locale]);

  const renewalsByDay = useMemo<Map<number, UserSubscription[]>>(() => {
    const map = new Map<number, UserSubscription[]>();
    for (const sub of subscriptions) {
      const days = getRenewalsInMonth(sub, selectedYear, selectedMonth);
      for (const day of days) {
        if (!map.has(day)) map.set(day, []);
        map.get(day)!.push(sub);
      }
    }
    return map;
  }, [subscriptions, selectedMonth, selectedYear]);

  const calendarGrid = useMemo<SubCalendarDay[][]>(() => {
    const today = new Date();
    const isCurrentMonthYear =
      today.getMonth() === selectedMonth - 1 && today.getFullYear() === selectedYear;
    const todayDate = today.getDate();

    const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
    const firstDayOfWeek = new Date(selectedYear, selectedMonth - 1, 1).getDay();
    const mondayOffset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    const prevMonthDays = new Date(selectedYear, selectedMonth - 1, 0).getDate();

    const grid: SubCalendarDay[][] = [];
    let dayCounter = 1;
    let nextMonthDay = 1;

    for (let row = 0; row < 6; row++) {
      const week: SubCalendarDay[] = [];
      for (let col = 0; col < 7; col++) {
        const cellIndex = row * 7 + col;
        if (cellIndex < mondayOffset) {
          week.push({
            date: prevMonthDays - mondayOffset + cellIndex + 1,
            isCurrentMonth: false,
            isToday: false,
            subscriptions: [],
          });
        } else if (dayCounter <= daysInMonth) {
          week.push({
            date: dayCounter,
            isCurrentMonth: true,
            isToday: isCurrentMonthYear && dayCounter === todayDate,
            subscriptions: renewalsByDay.get(dayCounter) ?? [],
          });
          dayCounter++;
        } else {
          week.push({
            date: nextMonthDay,
            isCurrentMonth: false,
            isToday: false,
            subscriptions: [],
          });
          nextMonthDay++;
        }
      }
      grid.push(week);
      if (dayCounter > daysInMonth) break;
    }

    return grid;
  }, [selectedMonth, selectedYear, renewalsByDay]);

  const totalRenewalAmount = useMemo(() => {
    let total = 0;
    for (const [, subs] of renewalsByDay) {
      for (const sub of subs) {
        if (sub.isActive) total += sub.amount;
      }
    }
    return total;
  }, [renewalsByDay]);

  return { calendarGrid, renewalsByDay, weekDayLabels, monthLabel, totalRenewalAmount };
}
