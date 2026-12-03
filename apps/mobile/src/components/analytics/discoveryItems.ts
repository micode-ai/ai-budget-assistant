import { router } from 'expo-router';
import type { Ionicons } from '@expo/vector-icons';
import { previousMonthParams } from '@/features/insights/previousMonth';
import { readAnchorDay } from '@/hooks/useFinancialMonth';

export interface DiscoveryItem {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  titleKey: string;
  subtitleKey: string;
  /** Marks the AI-written entries with a sparkle (phone strip). */
  ai?: boolean;
  onPress: () => void;
}

/**
 * The Analytics tab's "discover" entries — Spending Story, Scenario Simulator,
 * yearly and monthly Wrapped, Net worth, Wishlist, Real Salary — as ONE list. The desktop
 * `DiscoveryRow` lays them out as a card row, the phone `DiscoveryStrip` as a
 * horizontal strip; neither hardcodes its own copy, so an entry added here
 * reaches both layouts.
 *
 * `accountCount` gates the all-accounts entry (>= 2 accounts).
 * `onOpenStory` differs by platform (desktop opens a dialog, phone navigates),
 * which is the only reason it is a parameter.
 */
export function discoveryItems(selectedYear: number, onOpenStory: () => void, accountCount: number): DiscoveryItem[] {
  const items: DiscoveryItem[] = [
    { key: 'story', icon: 'book-outline', titleKey: 'story.viewStory', subtitleKey: 'story.title', ai: true, onPress: onOpenStory },
    {
      key: 'scenario',
      icon: 'flask-outline',
      titleKey: 'scenarioSimulator.title',
      subtitleKey: 'scenarioSimulator.subtitle',
      onPress: () => router.push('/scenario-simulator'),
    },
    {
      key: 'wrapped',
      icon: 'gift-outline',
      titleKey: 'wrapped.title',
      subtitleKey: 'wrapped.introSub',
      ai: true,
      onPress: () => router.push({ pathname: '/wrapped', params: { year: String(selectedYear) } }),
    },
    {
      // Monthly Wrapped (ABA-641): always the (financial) month just ended — the one the turnover-day push opens (ABA-782).
      key: 'month-wrapped',
      icon: 'calendar-outline',
      titleKey: 'wrapped.monthTitle',
      subtitleKey: 'wrapped.monthIntroSub',
      onPress: () => router.push({ pathname: '/wrapped', params: previousMonthParams(new Date(), readAnchorDay()) }),
    },
    {
      // All accounts together (ABA-799).
      key: 'net-worth',
      icon: 'stats-chart-outline',
      titleKey: 'netWorth.title',
      subtitleKey: 'netWorth.entrySub',
      onPress: () => router.push('/net-worth'),
    },
    {
      // Wishlist with a cooling-off timer (ABA-903): a planning tool beside the simulator.
      key: 'wishlist',
      icon: 'hourglass-outline',
      titleKey: 'wishlist.title',
      subtitleKey: 'wishlist.entrySub',
      onPress: () => router.push('/wishlist'),
    },
    {
      key: 'real-salary',
      icon: 'trending-up-outline',
      titleKey: 'realSalary.entryTitle',
      subtitleKey: 'realSalary.entrySub',
      onPress: () => router.push('/real-salary'),
    },
  ];
  // Spending across accounts only means something with two or more of them.
  if (accountCount >= 2) {
    items.splice(5, 0, {
      key: 'all-accounts',
      icon: 'layers-outline',
      titleKey: 'allAccounts.title',
      subtitleKey: 'allAccounts.entrySub',
      onPress: () => router.push('/all-accounts'),
    });
  }
  return items;
}
