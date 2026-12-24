import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { PaymentBucket, PaymentBucketKey } from '@/features/expenses/paymentMethod';

interface Props {
  buckets: PaymentBucket[];
  currency: string;
  /** Absent = the rows are not tappable (the list cannot reproduce the figure). */
  onSelect?: (key: PaymentBucketKey) => void;
}

/** Spend per payment method, shared by the phone and desktop Analytics screens. */
export function PaymentBreakdownCard({ buckets, currency, onSelect }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  if (!buckets.some((b) => b.key !== 'unspecified')) return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="card-outline" size={24} color={theme.colors.info} />
        <Text style={styles.title}>{t('paymentMethod.analyticsTitle')}</Text>
      </View>
      {buckets.map((b) => (
        <TouchableOpacity
          key={b.key}
          style={styles.row}
          disabled={!onSelect}
          accessibilityRole={onSelect ? 'button' : undefined}
          onPress={() => onSelect?.(b.key)}
        >
          <Text style={styles.text}>
            {t('paymentMethod.analyticsLine', {
              method: t(`paymentMethod.${b.key}`),
              amount: formatCurrency(b.total, currency),
              count: b.count,
            })}
          </Text>
          {onSelect && <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />}
        </TouchableOpacity>
      ))}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[3],
    ...theme.shadows.sm,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    marginBottom: theme.spacing[2],
  },
  title: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
    minHeight: 44,
  },
  text: {
    ...theme.textStyles.bodyMedium,
    fontSize: 14,
    color: theme.colors.textSecondary,
    flex: 1,
  },
});
