import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { KeyboardAwareScreen } from '@/components/KeyboardAwareScreen';
import type { WishlistScreenData } from '@/features/wishlist/useWishlistScreen';
import { useTheme, useStyles, type Theme } from '@/theme';
import {
  SavedByWaitingCard,
  WishlistAddForm,
  WishlistItemCard,
  WishlistLoading,
  WishlistSectionTitle,
} from './WishlistParts';

export interface WishlistLayoutProps {
  data: WishlistScreenData;
}

export interface WishlistPhoneProps extends WishlistLayoutProps {
  /** Open with the add form already open (the Plan tab's "+", read from `?add=1` by `WishlistView`). */
  initialAdding?: boolean;
}

/**
 * The phone (and narrow web) wishlist: an intro line, the add form behind a
 * button, "Ready to decide" above "Waiting", then "Saved by waiting".
 * Presentational — `data` comes from `WishlistView`, above the width split.
 */
export function WishlistPhone({ data, initialAdding = false }: WishlistPhoneProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const [adding, setAdding] = useState(initialAdding);
  const total = data.waiting.length + data.ready.length;

  let body: React.ReactNode;
  if (!data.loaded && data.error) {
    // A failed first load is NOT an empty list (web-data-loading's rule).
    body = (
      <EmptyState
        icon="cloud-offline-outline"
        title={t('wishlist.loadFailed')}
        action={{ label: t('common.retry'), onPress: () => void data.retry() }}
        style={styles.state}
      />
    );
  } else if (!data.loaded) {
    body = <WishlistLoading />;
  } else {
    body = (
      <>
        {data.error && (
          <Text style={styles.inlineError} onPress={() => void data.retry()}>
            {`${t('wishlist.loadFailed')} · ${t('common.retry')}`}
          </Text>
        )}
        {total === 0 && !adding && (
          <EmptyState
            icon="hourglass-outline"
            title={t('wishlist.emptyTitle')}
            body={t('wishlist.emptyBody')}
            action={data.canEdit ? { label: t('wishlist.add'), onPress: () => setAdding(true) } : undefined}
            style={styles.state}
          />
        )}
        {data.ready.length > 0 && (
          <>
            <WishlistSectionTitle title={t('wishlist.readySection')} count={data.ready.length} />
            {data.ready.map((item) => (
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
              />
            ))}
          </>
        )}
        {data.waiting.length > 0 && (
          <>
            <WishlistSectionTitle title={t('wishlist.waitingSection')} count={data.waiting.length} />
            {data.waiting.map((item) => (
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
              />
            ))}
          </>
        )}
        {(total > 0 || data.droppedCount > 0) && (
          <>
            <WishlistSectionTitle title={t('wishlist.decidedSection')} count={data.droppedCount} />
            <SavedByWaitingCard saved={data.saved} droppedCount={data.droppedCount} />
          </>
        )}
      </>
    );
  }

  return (
    <KeyboardAwareScreen
      style={styles.scroll}
      contentContainerStyle={[styles.content, { paddingBottom: theme.spacing[8] + insets.bottom }]}
    >
      <Text style={styles.intro}>{t('wishlist.intro')}</Text>
      {data.canEdit && data.loaded && (
        adding ? (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>{t('wishlist.addTitle')}</Text>
            <WishlistAddForm
              baseCurrency={data.baseCurrency}
              onSubmit={data.onCreate}
              onCancel={() => setAdding(false)}
            />
          </View>
        ) : (
          total > 0 && <Button label={t('wishlist.add')} onPress={() => setAdding(true)} icon="add" />
        )
      )}
      {!data.canEdit && <Text style={styles.viewerNote}>{t('wishlist.viewerNote')}</Text>}
      {body}
    </KeyboardAwareScreen>
  );
}

const createStyles = (theme: Theme) => ({
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing[4], gap: theme.spacing[3] },
  intro: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  state: { paddingVertical: theme.spacing[8] },
  inlineError: { ...theme.textStyles.bodySm, color: theme.colors.danger },
  viewerNote: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  formCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    ...theme.shadows.sm,
  },
  formTitle: { ...theme.textStyles.bodyLargeMedium, color: theme.colors.textPrimary, marginBottom: theme.spacing[1] },
});
