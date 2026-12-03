import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { SummaryTile } from '@/components/analytics/desktop/SummaryTile';
import { EmptyState } from '@/components/shared/EmptyState';
import { CONTENT_MAX_WIDTH } from '@/components/webLayout.constants';
import { useStyles, type Theme } from '@/theme';
import type { WishlistLayoutProps } from '../WishlistPhone';
import {
  SavedByWaitingCard,
  WishlistAddForm,
  WishlistItemCard,
  WishlistLoading,
  WishlistSectionTitle,
} from '../WishlistParts';

/** The rail's width beside the focus column (the dashboard / child-costs pattern). */
const RAIL_WIDTH = 320;

/**
 * The wishlist at >= 1024: three tiles (ready, waiting, saved by waiting), then
 * the lists as the focus column beside a rail holding the add form — always
 * open on desktop, there is room for it — and the "saved by waiting" card.
 * One page scroll, no shortcuts. Presentational: `data` comes from
 * `WishlistView.web.tsx`, which calls `useWishlistScreen` above the split.
 */
export function WishlistDesktop({ data }: WishlistLayoutProps) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const total = data.waiting.length + data.ready.length;

  const renderItems = (items: typeof data.waiting) =>
    items.map((item) => (
      <WishlistItemCard
        key={item.id}
        item={item}
        now={data.now}
        canEdit={data.canEdit}
        busy={data.busyIds.includes(item.id)}
        verdict={data.verdictFor(item)}
        onBuy={data.onBuy}
        onDrop={data.onDrop}
        onDelete={data.onDelete}
        dense
      />
    ));

  let focus: React.ReactNode;
  if (!data.loaded && data.error) {
    focus = (
      <EmptyState
        icon="cloud-offline-outline"
        title={t('wishlist.loadFailed')}
        action={{ label: t('common.retry'), onPress: () => void data.retry() }}
        style={styles.state}
      />
    );
  } else if (!data.loaded) {
    focus = <WishlistLoading />;
  } else if (total === 0) {
    focus = (
      <EmptyState
        icon="hourglass-outline"
        title={t('wishlist.emptyTitle')}
        body={t('wishlist.emptyBody')}
        style={styles.state}
      />
    );
  } else {
    focus = (
      <>
        {data.ready.length > 0 && (
          <>
            <WishlistSectionTitle title={t('wishlist.readySection')} count={data.ready.length} />
            {renderItems(data.ready)}
          </>
        )}
        {data.waiting.length > 0 && (
          <>
            <WishlistSectionTitle title={t('wishlist.waitingSection')} count={data.waiting.length} />
            {renderItems(data.waiting)}
          </>
        )}
      </>
    );
  }

  const savedTile =
    data.saved.length === 0
      ? '—'
      : data.saved.map((s) => `≈ ${formatCurrency(s.amount, s.currency)}`).join(' · ');

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
      {/* The title is the stack's slim desktop page bar (app/_layout.tsx); only the intro here. */}
      <Text style={styles.intro}>{t('wishlist.intro')}</Text>

      {data.loaded && (
        <View style={styles.tiles}>
          <SummaryTile label={t('wishlist.readySection')}>
            <Text style={styles.tileValue}>{String(data.ready.length)}</Text>
          </SummaryTile>
          <SummaryTile label={t('wishlist.waitingSection')}>
            <Text style={styles.tileValue}>{String(data.waiting.length)}</Text>
          </SummaryTile>
          <SummaryTile label={t('wishlist.savedTitle')}>
            <Text style={styles.tileValue} numberOfLines={2}>
              {savedTile}
            </Text>
            <Text style={styles.tileSub}>{t('wishlist.savedTileSub')}</Text>
          </SummaryTile>
        </View>
      )}

      {data.loaded && data.error && (
        <Text style={styles.inlineError} onPress={() => void data.retry()}>
          {`${t('wishlist.loadFailed')} · ${t('common.retry')}`}
        </Text>
      )}

      <View style={styles.columns}>
        <View style={styles.focus}>{focus}</View>
        <View style={styles.rail}>
          {data.canEdit ? (
            data.loaded && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t('wishlist.addTitle')}</Text>
                <WishlistAddForm baseCurrency={data.baseCurrency} onSubmit={data.onCreate} />
              </View>
            )
          ) : (
            <Text style={styles.viewerNote}>{t('wishlist.viewerNote')}</Text>
          )}
          {data.loaded && <SavedByWaitingCard saved={data.saved} droppedCount={data.droppedCount} />}
        </View>
      </View>
    </ScrollView>
  );
}

const createStyles = (theme: Theme) => ({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  page: {
    padding: theme.spacing[6],
    gap: theme.spacing[4],
    width: '100%' as const,
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center' as const,
  },
  intro: { ...theme.textStyles.body, color: theme.colors.textSecondary },
  tiles: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[4] },
  tileValue: {
    ...theme.textStyles.h2,
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums' as const],
  },
  tileSub: { ...theme.textStyles.caption, color: theme.colors.textTertiary, marginTop: theme.spacing[1] },
  inlineError: { ...theme.textStyles.bodySm, color: theme.colors.danger },
  columns: { flexDirection: 'row' as const, gap: theme.spacing[4], alignItems: 'flex-start' as const },
  focus: { flexGrow: 1, flexShrink: 1, minWidth: 0, gap: theme.spacing[3] },
  rail: { width: RAIL_WIDTH, flexShrink: 0, gap: theme.spacing[4] },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    ...theme.shadows.sm,
  },
  cardTitle: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, marginBottom: theme.spacing[1] },
  state: { paddingVertical: theme.spacing[10] },
  viewerNote: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
});
