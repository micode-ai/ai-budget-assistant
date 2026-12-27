import React from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { Vehicle, VehicleLifetime } from '@budget/shared-types';
import { parseDay } from '@/features/vehicles/vehicleDisplay';
import { getIntlLocale } from '@/i18n';
import { useStyles, type Theme } from '@/theme';

interface Props {
  vehicle: Vehicle;
  /** All-time figures; absent while loading or from an older API. */
  lifetime?: VehicleLifetime;
  currency: string;
}

/** An archived car's closing figure: when it was sold and what owning it cost, all time. */
export function VehicleSaleSummary({ vehicle, lifetime, currency }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const format = new Intl.DateTimeFormat(getIntlLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
  const rows = lifetime
    ? [
        { key: 'total', label: t('vehicles.lifetimeTotal'), value: lifetime.total },
        ...(lifetime.salePrice !== null && lifetime.netCost !== null
          ? [
              { key: 'sale', label: t('vehicles.lifetimeSale'), value: lifetime.salePrice },
              { key: 'net', label: t('vehicles.lifetimeNet'), value: lifetime.netCost },
            ]
          : []),
      ]
    : [];

  return (
    <View style={styles.block}>
      <Text style={styles.title}>
        {vehicle.soldAt
          ? t('vehicles.soldOn', { date: format.format(parseDay(vehicle.soldAt.slice(0, 10))) })
          : t('vehicles.archivedBadge')}
      </Text>
      {rows.map((r) => (
        <View key={r.key} style={styles.row}>
          <Text style={styles.label}>{r.label}</Text>
          <Text style={[styles.value, r.key === 'net' && styles.net]}>{formatCurrency(r.value, currency)}</Text>
        </View>
      ))}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  block: { marginTop: theme.spacing[2] },
  title: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary, marginBottom: theme.spacing[1] },
  row: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[0.5],
  },
  label: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, flexShrink: 1 },
  value: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary, fontVariant: ['tabular-nums' as const] },
  net: { ...theme.textStyles.bodySmMedium },
});
