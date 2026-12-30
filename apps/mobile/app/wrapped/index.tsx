import { useCallback, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Share,
  Switch,
  Platform,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolation,
  Easing,
  type SharedValue,
} from 'react-native-reanimated';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useStyles, type Theme } from '@/theme';
import { formatCurrency, formatFinancialMonth, withAmountsRevealed } from '@budget/shared-utils';
import { getIntlLocale } from '@/i18n';
import { useWrapped } from '@/features/insights/useWrapped';
import { maybeAskForReview } from '@/features/review/maybeAskForReview';
import {
  WrappedShareCard,
  type WrappedShareCardHandle,
  type WrappedSharePayload,
  type WrappedShareLine,
} from '@/components/wrapped/WrappedShareCard';
import type { WrappedCard } from '@budget/shared-types';
import { playLinkFor } from '@/features/share/shareApp';
import { storedCategoryLabel } from '@/features/categories/storedCategoryLabel';
import { fontFamilies } from '@/theme/typography';

const AnimatedGradient = Animated.createAnimatedComponent(LinearGradient);

// Curated 3-stop gradient per card type — gives the deck a lively, "wrapped"
// feel. Three stops read richer than two when a single gradient fills the whole
// screen behind the content.
const GRADIENTS: Record<WrappedCard['type'], [string, string, string]> = {
  intro: ['#7C3AED', '#9333EA', '#DB2777'],
  total_tracked: ['#1D4ED8', '#2563EB', '#0EA5E9'],
  top_merchant: ['#DB2777', '#EC4899', '#F97316'],
  biggest_month: ['#6D28D9', '#7C3AED', '#2563EB'],
  top_category: ['#047857', '#059669', '#10B981'],
  category_mix: ['#0E7490', '#0891B2', '#22D3EE'],
  receipts_scanned: ['#B45309', '#D97706', '#F59E0B'],
  savings: ['#047857', '#059669', '#14B8A6'],
  personal_inflation: ['#B91C1C', '#DC2626', '#F97316'],
  streak: ['#C2410C', '#EA580C', '#F59E0B'],
  biggest_purchase: ['#BE123C', '#E11D48', '#FB7185'],
  busiest_weekday: ['#4338CA', '#4F46E5', '#818CF8'],
  vs_last_month: ['#0F766E', '#0D9488', '#2DD4BF'],
  outro: ['#6D28D9', '#9333EA', '#DB2777'],
};

// Swipe commit thresholds — any gesture that clears either one advances by
// exactly ONE card, never more, regardless of how fast/far the fling is.
const COMMIT_DISTANCE_RATIO = 0.18; // fraction of screen width
const COMMIT_VELOCITY = 450; // px/s

// Signed percentage for the vs-last-month card: "+12.5%", "−8%", "0%".
function pctChange(n: number): string {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}%`;
}

function clampW(v: number, min: number, max: number) {
  'worklet';
  return Math.min(Math.max(v, min), max);
}

export default function WrappedScreen() {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const router = useRouter();
  const intlLocale = getIntlLocale();
  const { width, height } = useWindowDimensions();

  const params = useLocalSearchParams<{ year?: string; month?: string }>();
  const year = params.year ? Number(params.year) || undefined : undefined;
  // ?month=1..12 opens the monthly deck (ABA-641); the server echoes it back as data.month.
  const monthParam = params.month ? Number(params.month) || undefined : undefined;

  const { data, loading, error } = useWrapped(year, monthParam);
  const isMonthly = !!data?.month;
  const [hideAmounts, setHideAmounts] = useState(false);
  const shareCardRef = useRef<WrappedShareCardHandle>(null);

  // Live horizontal offset of the card strip (px, ≤ 0). Drives the strip
  // translation, the background cross-fade and the per-card parallax. Declared
  // before any early return so hook order stays stable.
  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);

  const stripStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const baseCurrency = data?.baseCurrency ?? 'USD';

  const money = useCallback(
    (n: number) => (hideAmounts ? '•••' : formatCurrency(n, baseCurrency)),
    [hideAmounts, baseCurrency],
  );

  const monthLabel = useCallback(
    (monthIndex: number, y: number) => {
      const name = new Date(y, monthIndex, 1).toLocaleDateString(intlLocale, { month: 'long' });
      return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${y}`;
    },
    [intlLocale],
  );

  // "September 2026" on a monthly deck, "2026" on the yearly one. An anchored
  // financial month also carries its span (ABA-782): "September 2026 (10 Sep – 9 Oct)".
  const span = useMemo(() => {
    if (!data?.periodStart || !data?.periodEnd) return null;
    const day = (iso: string) => {
      const [y, m, d] = iso.split('-').map(Number);
      return new Date(y, m - 1, d);
    };
    return formatFinancialMonth(day(data.periodStart), day(data.periodEnd), intlLocale).range;
  }, [data?.periodStart, data?.periodEnd, intlLocale]);
  const periodLabel = data?.month
    ? `${monthLabel(data.month - 1, data.year)}${span ? ` (${span})` : ''}`
    : String(data?.year ?? '');
  const shareTitle = data?.month
    ? t('wrapped.monthShareTitle', { period: periodLabel })
    : t('wrapped.shareTitle', { year: data?.year });

  const weekdayLabel = useCallback(
    (weekday: number) => {
      // 2024-01-07 was a Sunday, so +weekday lands on the right day of the week.
      const name = new Date(2024, 0, 7 + weekday).toLocaleDateString(intlLocale, { weekday: 'long' });
      return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
    },
    [intlLocale],
  );

  const buildShareMessage = useCallback((): string => {
    if (!data) return '';
    const lines: string[] = [shareTitle];
    for (const c of data.cards) {
      switch (c.type) {
        case 'total_tracked':
          lines.push(`💸 ${t('wrapped.shareSpent', { value: money(c.totalExpenses) })}`);
          break;
        case 'top_merchant':
          lines.push(`🏪 ${t('wrapped.shareMerchant', { name: c.name, count: c.visits })}`);
          break;
        case 'biggest_month':
          lines.push(`📅 ${t('wrapped.shareMonth', { month: monthLabel(c.monthIndex, data.year) })}`);
          break;
        case 'top_category':
          lines.push(`🏆 ${t('wrapped.shareCategory', { name: storedCategoryLabel(c.categoryId, c.name), percent: c.percentage })}`);
          break;
        case 'receipts_scanned':
          lines.push(`🧾 ${t('wrapped.shareReceipts', { count: c.count })}`);
          break;
        case 'savings':
          lines.push(`💰 ${t('wrapped.shareSaved', { value: money(c.netSavings) })}`);
          break;
        case 'personal_inflation':
          if (c.indexPct != null) {
            lines.push(`📈 ${t('wrapped.shareInflation', { percent: c.indexPct })}`);
          }
          break;
        case 'streak':
          lines.push(`🔥 ${t('wrapped.shareStreak', { count: c.longestStreak })}`);
          break;
        case 'biggest_purchase':
          lines.push(`🛍️ ${t('wrapped.shareBiggestPurchase', { value: money(c.amount) })}`);
          break;
        case 'busiest_weekday':
          lines.push(`📆 ${t('wrapped.shareWeekday', { weekday: weekdayLabel(c.weekday) })}`);
          break;
        case 'vs_last_month':
          lines.push(`📊 ${t('wrapped.shareVsLastMonth', { change: pctChange(c.changePct) })}`);
          break;
        default:
          break;
      }
    }
    lines.push('');
    lines.push(t('wrapped.shareCta'));
    lines.push(playLinkFor('share-image', 'wrapped'));
    return lines.join('\n');
  }, [data, t, money, monthLabel, shareTitle, weekdayLabel]);

  // Same per-card selection as buildShareMessage above, restructured into
  // {emoji,label} rows for the rendered story-card image. `money()` already
  // honors hideAmounts, so masked values flow through here identically to
  // the text-share path.
  const buildSharePayload = useCallback((): WrappedSharePayload | null => {
    if (!data) return null;
    const lines: WrappedShareLine[] = [];
    const push = (emoji: string, label: string) => lines.push({ emoji, label, value: '' });
    for (const c of data.cards) {
      switch (c.type) {
        case 'total_tracked':
          push('💸', t('wrapped.shareSpent', { value: money(c.totalExpenses) }));
          break;
        case 'top_merchant':
          push('🏪', t('wrapped.shareMerchant', { name: c.name, count: c.visits }));
          break;
        case 'biggest_month':
          push('📅', t('wrapped.shareMonth', { month: monthLabel(c.monthIndex, data.year) }));
          break;
        case 'top_category':
          push('🏆', t('wrapped.shareCategory', { name: storedCategoryLabel(c.categoryId, c.name), percent: c.percentage }));
          break;
        case 'receipts_scanned':
          push('🧾', t('wrapped.shareReceipts', { count: c.count }));
          break;
        case 'savings':
          push('💰', t('wrapped.shareSaved', { value: money(c.netSavings) }));
          break;
        case 'personal_inflation':
          if (c.indexPct != null) {
            push('📈', t('wrapped.shareInflation', { percent: c.indexPct }));
          }
          break;
        case 'streak':
          push('🔥', t('wrapped.shareStreak', { count: c.longestStreak }));
          break;
        case 'biggest_purchase':
          push('🛍️', t('wrapped.shareBiggestPurchase', { value: money(c.amount) }));
          break;
        case 'busiest_weekday':
          push('📆', t('wrapped.shareWeekday', { weekday: weekdayLabel(c.weekday) }));
          break;
        case 'vs_last_month':
          push('📊', t('wrapped.shareVsLastMonth', { change: pctChange(c.changePct) }));
          break;
        default:
          break;
      }
    }
    return {
      // names the file: wrapped-2026.png, or wrapped-2026-09.png for a month
      year: data.month ? `${data.year}-${String(data.month).padStart(2, '0')}` : data.year,
      title: shareTitle,
      lines,
      footer: t('wrapped.shareCta'),
    };
  }, [data, t, money, monthLabel, shareTitle, weekdayLabel]);

  const onShare = useCallback(async () => {
    // Native: try the rendered PNG story card first; fall back to the text
    // share on any failure so the button is never a dead end. Web keeps the
    // text-only path — the WebView-canvas + expo-sharing file share is
    // unreliable in a browser context.
    if (Platform.OS !== 'web') {
      const payload = withAmountsRevealed(buildSharePayload);
      if (payload) {
        try {
          const ok = await shareCardRef.current?.share(payload);
          if (ok) {
            // Someone who shares their year in review is the likeliest person
            // in the app to leave a good rating. Self-throttling (ABA-485).
            void maybeAskForReview();
            return;
          }
        } catch {
          // fall through to text share
        }
      }
    }
    try {
      await Share.share({ message: withAmountsRevealed(buildShareMessage) });
      void maybeAskForReview();
    } catch {
      // user dismissed / share unavailable — no-op
    }
  }, [buildShareMessage, buildSharePayload]);

  // ── Loading / error / empty states ──────────────────────
  if (loading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color={styles.spinner.color} />
      </SafeAreaView>
    );
  }

  if (error || !data || !data.hasEnoughData) {
    return (
      <SafeAreaView style={styles.centered}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('a11y.close')} style={styles.closeAbsolute} onPress={() => router.back()}>
          <Ionicons name="close" size={28} color={styles.emptyText.color} />
        </TouchableOpacity>
        <Ionicons name="sparkles-outline" size={48} color={styles.emptyText.color} />
        <Text style={styles.emptyTitle}>{t('wrapped.notEnoughData')}</Text>
        <Text style={styles.emptyText}>
          {monthParam ? t('wrapped.notEnoughDataMonthDesc') : t('wrapped.notEnoughDataDesc')}
        </Text>
      </SafeAreaView>
    );
  }

  const cards = data.cards;
  const count = cards.length;
  const minX = -(count - 1) * width;

  // One-card-per-gesture pan. `activeOffsetX` keeps taps (close/share) and the
  // outro Switch from arming a horizontal swipe; `failOffsetY` yields to any
  // dominant vertical motion. On release we commit to cur±1 only — a fast fling
  // can never skip a card.
  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-18, 18])
    .onStart(() => {
      startX.value = translateX.value;
    })
    .onUpdate((e) => {
      translateX.value = clampW(startX.value + e.translationX, minX, 0);
    })
    .onEnd((e) => {
      const cur = Math.round(-startX.value / width);
      let target = cur;
      if (e.translationX <= -width * COMMIT_DISTANCE_RATIO || e.velocityX <= -COMMIT_VELOCITY) {
        target = cur + 1;
      } else if (e.translationX >= width * COMMIT_DISTANCE_RATIO || e.velocityX >= COMMIT_VELOCITY) {
        target = cur - 1;
      }
      target = clampW(target, 0, count - 1);
      translateX.value = withTiming(-target * width, {
        duration: 320,
        easing: Easing.out(Easing.cubic),
      });
    });

  return (
    <GestureHandlerRootView style={styles.root}>
      {/* Persistent, cross-fading background gradient. Each card's gradient is a
          full-screen layer whose opacity tracks how close the strip is to that
          card, so the background morphs smoothly as you swipe. */}
      {cards.map((card, i) => (
        <BgLayer key={`bg-${i}`} translateX={translateX} width={width} index={i} colors={GRADIENTS[card.type]} />
      ))}

      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.strip, { width: count * width }, stripStyle]}>
          {cards.map((card, i) => (
            <CardSlide key={`${card.type}-${i}`} translateX={translateX} width={width} index={i}>
              <SafeAreaView style={[styles.cardSafe, { width, height }]}>
                <View style={styles.cardBody}>{renderCard(card, data.year)}</View>
              </SafeAreaView>
            </CardSlide>
          ))}
        </Animated.View>
      </GestureDetector>

      {/* Overlay chrome: close + progress dots */}
      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topBar}>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('a11y.close')} onPress={() => router.back()} hitSlop={12}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          <View style={styles.dots}>
            {cards.map((_, i) => (
              <Dot key={i} translateX={translateX} width={width} index={i} />
            ))}
          </View>
          <View style={{ width: 28 }} />
        </View>
      </SafeAreaView>

      {/* Hidden off-screen renderer for the "share as image" story card (native only). */}
      {Platform.OS !== 'web' && <WrappedShareCard ref={shareCardRef} />}
    </GestureHandlerRootView>
  );

  // Renders the inner content for one card (icon + big value + label + sub).
  function renderCard(card: WrappedCard, y: number) {
    switch (card.type) {
      case 'intro':
        return (
          <>
            <Text style={styles.emoji}>🎁</Text>
            <Text style={styles.bigTitle}>
              {isMonthly ? t('wrapped.monthIntroTitle', { period: periodLabel }) : t('wrapped.introTitle', { year: card.year })}
            </Text>
            <Text style={styles.sub}>{isMonthly ? t('wrapped.monthIntroSub') : t('wrapped.introSub')}</Text>
            <Text style={styles.swipeHint}>{t('wrapped.swipeHint')}</Text>
          </>
        );
      case 'total_tracked':
        return (
          <>
            <Text style={styles.emoji}>💸</Text>
            <Text style={styles.label}>{t('wrapped.totalTracked')}</Text>
            <Text style={styles.hero}>{money(card.totalExpenses)}</Text>
            <Text style={styles.sub}>{isMonthly ? t('wrapped.spentLabelMonth') : t('wrapped.spentLabel')}</Text>
            <View style={styles.statRow}>
              <Stat value={money(card.totalIncome)} label={t('wrapped.earnedLabel')} styles={styles} />
              <Stat value={String(card.transactionCount)} label={t('wrapped.transactions')} styles={styles} />
            </View>
          </>
        );
      case 'top_merchant':
        return (
          <>
            <Text style={styles.emoji}>🏪</Text>
            <Text style={styles.label}>{t('wrapped.topMerchant')}</Text>
            <Text style={styles.hero}>{card.name}</Text>
            <Text style={styles.sub}>{t('wrapped.merchantVisits', { count: card.visits })}</Text>
            <Text style={styles.subSmall}>{t('wrapped.merchantSpent', { value: money(card.totalSpent) })}</Text>
          </>
        );
      case 'biggest_month':
        return (
          <>
            <Text style={styles.emoji}>📅</Text>
            <Text style={styles.label}>{t('wrapped.biggestMonth')}</Text>
            <Text style={styles.hero}>{monthLabel(card.monthIndex, y)}</Text>
            <Text style={styles.sub}>{money(card.amount)}</Text>
          </>
        );
      case 'top_category':
        return (
          <>
            <Text style={styles.emoji}>🏆</Text>
            <Text style={styles.label}>{t('wrapped.topCategory')}</Text>
            <Text style={styles.hero}>{storedCategoryLabel(card.categoryId, card.name)}</Text>
            <Text style={styles.sub}>{money(card.amount)}</Text>
            <Text style={styles.subSmall}>{t('wrapped.ofSpending', { percent: card.percentage })}</Text>
          </>
        );
      case 'category_mix':
        return (
          <>
            <Text style={styles.emoji}>🎨</Text>
            <Text style={styles.label}>{t('wrapped.categoryMix')}</Text>
            <View style={styles.mixList}>
              {card.categories.map((c, i) => (
                <View key={`${c.categoryId ?? 'x'}-${i}`} style={styles.mixRow}>
                  <View style={[styles.mixDot, { backgroundColor: c.color ?? '#ffffff88' }]} />
                  <Text style={styles.mixName} numberOfLines={1}>{storedCategoryLabel(c.categoryId, c.name)}</Text>
                  <Text style={styles.mixPct}>{c.percentage}%</Text>
                </View>
              ))}
            </View>
          </>
        );
      case 'receipts_scanned':
        return (
          <>
            <Text style={styles.emoji}>🧾</Text>
            <Text style={styles.hero}>{card.count}</Text>
            <Text style={styles.label}>{t('wrapped.receiptsScanned')}</Text>
            <Text style={styles.sub}>{t('wrapped.receiptsScannedDesc')}</Text>
          </>
        );
      case 'savings': {
        const positive = card.netSavings >= 0;
        return (
          <>
            <Text style={styles.emoji}>{positive ? '💰' : '📉'}</Text>
            <Text style={styles.label}>{positive ? t('wrapped.saved') : t('wrapped.overspent')}</Text>
            <Text style={styles.hero}>{money(Math.abs(card.netSavings))}</Text>
            {card.savingsRate != null && (
              <Text style={styles.sub}>{t('wrapped.savingsRate', { percent: card.savingsRate })}</Text>
            )}
            {card.savedVsLastYear != null && (
              <Text style={styles.subSmall}>
                {t('wrapped.savedVsLastYear', {
                  value: money(Math.abs(card.savedVsLastYear)),
                  direction: card.savedVsLastYear >= 0 ? '▲' : '▼',
                })}
              </Text>
            )}
          </>
        );
      }
      case 'personal_inflation':
        return (
          <>
            <Text style={styles.emoji}>📈</Text>
            <Text style={styles.label}>{t('wrapped.personalInflation')}</Text>
            <Text style={styles.hero}>{card.indexPct != null ? `${card.indexPct > 0 ? '+' : ''}${card.indexPct}%` : '—'}</Text>
            <Text style={styles.sub}>{t('wrapped.inflationDesc')}</Text>
          </>
        );
      case 'streak':
        return (
          <>
            <Text style={styles.emoji}>🔥</Text>
            <Text style={styles.hero}>{t('wrapped.streakDays', { count: card.longestStreak })}</Text>
            <Text style={styles.label}>{t('wrapped.longestStreak')}</Text>
          </>
        );
      case 'biggest_purchase':
        return (
          <>
            <Text style={styles.emoji}>🛍️</Text>
            <Text style={styles.label}>{t('wrapped.biggestPurchase')}</Text>
            <Text style={styles.hero}>{money(card.amount)}</Text>
            {(card.merchant || card.categoryName) && (
              <Text style={styles.sub}>{[card.merchant, card.categoryName].filter(Boolean).join(' · ')}</Text>
            )}
            <Text style={styles.subSmall}>
              {new Date(`${card.date}T12:00:00`).toLocaleDateString(intlLocale, { day: 'numeric', month: 'long' })}
            </Text>
          </>
        );
      case 'busiest_weekday':
        return (
          <>
            <Text style={styles.emoji}>📆</Text>
            <Text style={styles.label}>{t('wrapped.busiestWeekday')}</Text>
            <Text style={styles.hero}>{weekdayLabel(card.weekday)}</Text>
            <Text style={styles.sub}>{money(card.amount)}</Text>
            <Text style={styles.subSmall}>{t('wrapped.busiestWeekdayDesc')}</Text>
          </>
        );
      case 'vs_last_month':
        return (
          <>
            <Text style={styles.emoji}>{card.changePct > 0 ? '📈' : '📉'}</Text>
            <Text style={styles.label}>{t('wrapped.vsLastMonth')}</Text>
            <Text style={styles.hero}>{pctChange(card.changePct)}</Text>
            <Text style={styles.sub}>
              {card.changePct > 0
                ? t('wrapped.vsLastMonthMore')
                : card.changePct < 0
                  ? t('wrapped.vsLastMonthLess')
                  : t('wrapped.vsLastMonthSame')}
            </Text>
            <Text style={styles.subSmall}>{`${money(card.prevTotalExpenses)} → ${money(card.totalExpenses)}`}</Text>
          </>
        );
      case 'outro':
        return (
          <>
            <Text style={styles.emoji}>✨</Text>
            <Text style={styles.bigTitle}>
              {isMonthly ? t('wrapped.monthOutroTitle', { period: periodLabel }) : t('wrapped.outroTitle', { year: card.year })}
            </Text>
            <Text style={styles.sub}>{isMonthly ? t('wrapped.monthOutroDesc') : t('wrapped.outroDesc')}</Text>
            <View style={styles.hideRow}>
              <Text style={styles.hideLabel}>{t('wrapped.hideAmounts')}</Text>
              <Switch value={hideAmounts} onValueChange={setHideAmounts} />
            </View>
            <TouchableOpacity style={styles.shareBtn} onPress={onShare} activeOpacity={0.85}>
              <Ionicons name="share-social" size={20} color="#111" />
              <Text style={styles.shareBtnText}>{t('wrapped.share')}</Text>
            </TouchableOpacity>
          </>
        );
      default:
        return null;
    }
  }
}

// One full-screen background gradient whose opacity fades with the strip's
// distance from `index`. Neighbouring layers always sum to ~1 opacity, so the
// background morphs continuously and never shows the black root through a seam.
function BgLayer({
  translateX,
  width,
  index,
  colors,
}: {
  translateX: SharedValue<number>;
  width: number;
  index: number;
  colors: [string, string, string];
}) {
  const style = useAnimatedStyle(() => {
    const progress = -translateX.value / width;
    const d = Math.abs(progress - index);
    return { opacity: d >= 1 ? 0 : 1 - d };
  });
  return (
    <AnimatedGradient
      colors={colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[StyleSheet.absoluteFill, style]}
    />
  );
}

// A single card slide with a gentle depth effect: the centred card is full
// size/opacity, neighbours scale down and fade — a subtle parallax that makes
// the transition feel crafted rather than a flat pager.
function CardSlide({
  translateX,
  width,
  index,
  children,
}: {
  translateX: SharedValue<number>;
  width: number;
  index: number;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const progress = -translateX.value / width;
    const d = progress - index;
    const scale = interpolate(d, [-1, 0, 1], [0.88, 1, 0.88], Extrapolation.CLAMP);
    const opacity = interpolate(d, [-0.85, 0, 0.85], [0.25, 1, 0.25], Extrapolation.CLAMP);
    return { transform: [{ scale }], opacity };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

// Progress dot that smoothly grows/brightens as its card becomes active,
// instead of a hard on/off toggle.
function Dot({
  translateX,
  width,
  index,
}: {
  translateX: SharedValue<number>;
  width: number;
  index: number;
}) {
  const style = useAnimatedStyle(() => {
    const progress = -translateX.value / width;
    const d = Math.abs(progress - index);
    const active = d >= 1 ? 0 : 1 - d;
    return {
      opacity: 0.4 + active * 0.6,
      width: 7 + active * 5,
    };
  });
  return <Animated.View style={[dotBase, style]} />;
}

const dotBase = {
  height: 7,
  borderRadius: 4,
  backgroundColor: '#fff',
};

function Stat({ value, label, styles }: { value: string; label: string; styles: ReturnType<typeof createStyles> }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  root: { flex: 1, backgroundColor: '#000', overflow: 'hidden' as const },
  spinner: { color: theme.colors.primary },
  centered: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.background,
    padding: 32,
    gap: 12,
  },
  closeAbsolute: { position: 'absolute' as const, top: 48, left: 20 },
  emptyTitle: { fontSize: 20, fontFamily: fontFamilies.bold, color: theme.colors.textPrimary, textAlign: 'center' as const },
  emptyText: { fontFamily: fontFamilies.regular, fontSize: 15, color: theme.colors.textSecondary, textAlign: 'center' as const },
  strip: { flexDirection: 'row' as const, height: '100%' as const },
  cardSafe: { flex: 1 },
  cardBody: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: 32,
    gap: 12,
  },
  emoji: { fontFamily: fontFamilies.regular, fontSize: 48, marginBottom: 8 },
  bigTitle: { fontSize: 32, fontFamily: fontFamilies.bold, color: '#fff', textAlign: 'center' as const },
  hero: { fontSize: 36, fontFamily: fontFamilies.bold, color: '#fff', textAlign: 'center' as const },
  label: { fontSize: 15, fontFamily: fontFamilies.semiBold, color: '#ffffffcc', textTransform: 'uppercase' as const, letterSpacing: 1 },
  sub: { fontSize: 20, fontFamily: fontFamilies.semiBold, color: '#fff', textAlign: 'center' as const },
  subSmall: { fontFamily: fontFamilies.regular, fontSize: 15, color: '#ffffffcc', textAlign: 'center' as const },
  swipeHint: { fontFamily: fontFamilies.regular, fontSize: 13, color: '#ffffffaa', marginTop: 24 },
  statRow: { flexDirection: 'row' as const, gap: 32, marginTop: 20 },
  stat: { alignItems: 'center' as const },
  statValue: { fontSize: 22, fontFamily: fontFamilies.bold, color: '#fff' },
  statLabel: { fontFamily: fontFamilies.regular, fontSize: 13, color: '#ffffffcc', marginTop: 2 },
  mixList: { width: '100%' as const, gap: 12, marginTop: 12 },
  mixRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10 },
  mixDot: { width: 12, height: 12, borderRadius: 6 },
  mixName: { flex: 1, fontSize: 16, fontFamily: fontFamilies.semiBold, color: '#fff' },
  mixPct: { fontSize: 16, fontFamily: fontFamilies.bold, color: '#fff' },
  overlay: { position: 'absolute' as const, top: 0, left: 0, right: 0 },
  topBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  dots: { flexDirection: 'row' as const, gap: 6, flex: 1, justifyContent: 'center' as const, alignItems: 'center' as const, flexWrap: 'wrap' as const },
  hideRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, marginTop: 16 },
  hideLabel: { fontSize: 15, color: '#fff', fontFamily: fontFamilies.semiBold },
  shareBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    backgroundColor: '#fff',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 30,
    marginTop: 12,
  },
  shareBtnText: { fontSize: 16, fontFamily: fontFamilies.bold, color: '#111' },
});
