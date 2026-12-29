import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { PaymentMethod } from '@budget/shared-types';
import { useStyles, useTheme, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { CARD_LABEL_MAX, PAYMENT_METHOD_OPTIONS } from '@/features/expenses/paymentMethod';

interface PaymentMethodFieldProps {
  method: PaymentMethod | null;
  card: string;
  onMethod: (m: PaymentMethod | null) => void;
  onCard: (text: string) => void;
  /** Inside a titled card: no label and no margins of its own. */
  bare?: boolean;
}

/**
 * Optional "Paid by" chips (ABA-959). Tapping the active chip clears it; the card
 * name input appears only for `card`. Purely presentational.
 */
export function PaymentMethodField({ method, card, onMethod, onCard, bare = false }: PaymentMethodFieldProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={!bare && styles.container}>
      {!bare && <Text style={styles.label}>{t('paymentMethod.label')}</Text>}
      <View style={[styles.chips, bare && styles.chipsBare]}>
        {PAYMENT_METHOD_OPTIONS.map((m) => {
          const active = method === m;
          return (
            <TouchableOpacity
              key={m}
              style={[styles.chip, active && styles.chipSelected]}
              onPress={() => onMethod(active ? null : m)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.chipText, active && styles.chipTextSelected]} numberOfLines={1}>
                {t(`paymentMethod.${m}`)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {method === 'card' && (
        <TextInput
          style={styles.input}
          value={card}
          onChangeText={onCard}
          maxLength={CARD_LABEL_MAX}
          placeholder={t('paymentMethod.cardPlaceholder')}
          placeholderTextColor={theme.colors.textDisabled}
          accessibilityLabel={t('paymentMethod.cardPlaceholder')}
        />
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  container: { marginHorizontal: 16, marginBottom: 12 },
  label: { fontFamily: fontFamilies.regular, fontSize: 16, color: theme.colors.textPrimary },
  chips: { flexDirection: 'row' as const, gap: 8, marginTop: 8 },
  chipsBare: { marginTop: 0 },
  chip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
  },
  chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontFamily: fontFamilies.regular, fontSize: 13, color: theme.colors.textSecondary },
  chipTextSelected: { fontFamily: fontFamilies.semiBold, color: theme.colors.textInverse },
  input: {
    marginTop: 8,
    fontFamily: fontFamilies.medium,
    fontSize: 16,
    color: theme.colors.textPrimary,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingVertical: 4,
  },
});
