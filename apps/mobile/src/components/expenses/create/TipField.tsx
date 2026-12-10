import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { TIP_PERCENT_CHIPS, activeTipPercent, tipFromPercent } from '@/features/expenses/tip';

interface TipFieldProps {
  /** The bill before the tip, already evaluated; 0 while empty or invalid. */
  bill: number;
  /** The tip input text. */
  value: string;
  onChange: (text: string) => void;
}

/**
 * Optional "Tip" row with percent chips (ABA-957). The saved total is the bill
 * plus this tip; the tip is also recorded on its own (`Expense.tipAmount`).
 * Purely presentational — the form owns the state and does the arithmetic.
 */
export function TipField({ bill, value, onChange }: TipFieldProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const tip = parseFloat(value.replace(',', '.')) || 0;
  const active = activeTipPercent(bill, tip);

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.label}>{t('tip.label')}</Text>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={onChange}
          placeholder={t('tip.placeholder')}
          placeholderTextColor={theme.colors.textDisabled}
          keyboardType="decimal-pad"
          accessibilityLabel={t('tip.label')}
        />
      </View>
      <View style={styles.chips}>
        {TIP_PERCENT_CHIPS.map((p) => (
          <TouchableOpacity
            key={p}
            style={[styles.chip, active === p && styles.chipSelected]}
            // Tapping the active chip again clears the tip.
            onPress={() => {
              if (active === p) onChange('');
              else onChange(String(tipFromPercent(bill, p)));
            }}
            disabled={!(bill > 0)}
            accessibilityRole="button"
            accessibilityState={{ selected: active === p, disabled: !(bill > 0) }}
          >
            <Text style={[styles.chipText, active === p && styles.chipTextSelected]}>{p}%</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  container: { marginHorizontal: 16, marginBottom: 12 },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  label: { fontFamily: fontFamilies.regular, fontSize: 16, color: theme.colors.textPrimary },
  input: {
    minWidth: 110,
    textAlign: 'right' as const,
    fontFamily: fontFamilies.medium,
    fontSize: 16,
    color: theme.colors.textPrimary,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingVertical: 4,
  },
  chips: { flexDirection: 'row' as const, gap: 8, marginTop: 8 },
  chip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
  },
  chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { fontFamily: fontFamilies.regular, fontSize: 13, color: theme.colors.textSecondary },
  chipTextSelected: { fontFamily: fontFamilies.semiBold, color: theme.colors.textInverse },
});
