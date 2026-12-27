import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { Vehicle, VehicleHistory } from '@budget/shared-types';
import { api } from '@/services/api';
import { useTheme, useStyles, type Theme } from '@/theme';
import { VehicleSaleSummary } from './VehicleSaleSummary';

interface Props {
  vehicle: Vehicle;
  canEdit: boolean;
  onEditSale: () => void;
  onRestore: () => void;
}

/** A sold car in the collapsed section: its all-time figure, its history, and the way back. */
export function ArchivedVehicleCard({ vehicle, canEdit, onEditSale, onRestore }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [history, setHistory] = useState<VehicleHistory | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    api
      .getVehicleHistory(vehicle.id, 0)
      .then((h) => {
        if (!cancelled) setHistory(h);
      })
      .catch((err) => {
        console.warn('Vehicle history unavailable', err);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [vehicle.id, vehicle.updatedAt]);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="car-outline" size={20} color={theme.colors.textSecondary} />
        <Text style={styles.title} numberOfLines={1}>
          {vehicle.name}
        </Text>
      </View>
      <VehicleSaleSummary vehicle={vehicle} lifetime={history?.lifetime} currency={history?.currencyCode ?? 'USD'} />
      {failed && <Text style={styles.note}>{t('vehicles.loadFailed')}</Text>}
      {!failed && !history && <ActivityIndicator color={theme.colors.primary} />}
      {history?.fxApproximate && <Text style={styles.note}>{t('vehicles.fxApprox')}</Text>}

      <TouchableOpacity
        onPress={() => router.push(`/vehicles/${vehicle.id}` as any)}
        style={styles.action}
        accessibilityRole="link"
      >
        <Text style={styles.link}>{t('vehicles.openDetails')}</Text>
      </TouchableOpacity>
      {canEdit && (
        <View style={styles.actions}>
          <TouchableOpacity onPress={onRestore} style={styles.action} accessibilityRole="button">
            <Text style={styles.link}>{t('vehicles.restore')}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onEditSale} style={styles.action} accessibilityRole="button">
            <Text style={styles.link}>{t('vehicles.saleEdit')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[3],
  },
  header: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[3] },
  title: { ...theme.textStyles.bodyLargeSemiBold, color: theme.colors.textPrimary, flex: 1 },
  note: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  actions: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[4] },
  action: { alignSelf: 'flex-start' as const, paddingVertical: theme.spacing[1], marginTop: theme.spacing[1] },
  link: { ...theme.textStyles.bodyMedium, color: theme.colors.primary },
});
