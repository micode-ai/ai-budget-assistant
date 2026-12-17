import { View, Text } from 'react-native';
import React from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles } from '@/theme';
import { ExpenseMapView } from '@/components/map/ExpenseMapView';
import type { useExpensesScreenData } from '@/features/expenses/useExpensesScreenData';
import { createStyles } from './mapStyles';

export function ExpensesMobileMap({
  points,
  missingCount,
}: {
  points: ReturnType<typeof useExpensesScreenData>['mapPoints'];
  missingCount: number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.mapContainer}>
      {missingCount > 0 && (
        <View style={styles.mapBanner}>
          <Ionicons name="information-circle-outline" size={16} color={theme.colors.textSecondary} />
          <Text style={styles.mapBannerText}>{t('map.noLocationCount', { count: missingCount })}</Text>
        </View>
      )}
      <ExpenseMapView
        points={points}
        openLabel={t('map.open')}
        onPointPress={(pointId) => router.push(`/expense/${pointId}`)}
        style={styles.map}
      />
    </View>
  );
}
