import React, { useCallback } from 'react';
import { View, FlatList, Text, StyleSheet, RefreshControl } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LoadGate } from '@/components/shared/LoadGate';
import { useListLoad } from '@/features/loading/useListLoad';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useFamilyFeedStore } from '@/stores/familyFeedStore';
import { FeedGroupCard } from '@/components/feed/FeedGroupCard';
import type { FeedGroup } from '@budget/shared-types';
import { fontFamilies } from '@/theme/typography';

export default function FamilyFeedScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { groups, isLoading, loadFeed } = useFamilyFeedStore();
  const status = useListLoad('familyFeed', loadFeed);

  useFocusEffect(
    useCallback(() => {
      void loadFeed();
    }, [loadFeed]),
  );

  const renderItem = useCallback(({ item }: { item: FeedGroup }) => <FeedGroupCard group={item} />, []);
  const keyExtractor = useCallback((item: FeedGroup) => item.id, []);

  if (groups.length === 0 && status !== 'ready') {
    return <LoadGate failed={status === 'failed'} onRetry={() => void loadFeed()} />;
  }

  return (
    <FlatList
      data={groups}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      contentContainerStyle={[styles.list, groups.length === 0 && styles.emptyContainer]}
      refreshControl={
        <RefreshControl refreshing={isLoading} onRefresh={loadFeed} tintColor={theme.colors.primary} />
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={[styles.emptyTitle, { color: theme.colors.textPrimary }]}>{t('familyFeed.noActivity')}</Text>
          <Text style={[styles.emptyDesc, { color: theme.colors.textSecondary }]}>{t('familyFeed.noActivityDesc')}</Text>
        </View>
      }
    />
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    list: { padding: 16, paddingBottom: 40 },
    emptyContainer: { flex: 1 },
    empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 32 },
    emptyTitle: { fontSize: 16, fontFamily: fontFamilies.semiBold, textAlign: 'center' },
    emptyDesc: { fontFamily: fontFamilies.regular, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  });
