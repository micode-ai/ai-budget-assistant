import { useState } from 'react';
import { Platform, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { DatePicker } from '@/components/DatePicker';
import type { RecurringExpenseFieldsState } from '@/hooks/useRecurringExpenseFields';
import type { SeriesEndMode } from '@/features/expenses/recurringEnd';
import { getIntlLocale } from '@/i18n';
import { useStyles, useTheme, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { formatDate } from '@budget/shared-utils';

const MODES: SeriesEndMode[] = ['never', 'date', 'count'];
const MODE_LABELS = { never: 'recurring.endsNever', date: 'recurring.endsOnDate', count: 'recurring.endsAfter' } as const;

type Props = Pick<
  RecurringExpenseFieldsState,
  'endsMode' | 'setEndsMode' | 'endsDate' | 'setEndsDate' | 'endsCount' | 'setEndsCount'
> & {
  minimumDate: Date;
  /** What the typed number counts: all payments, or those still to come. */
  countLabel: string;
};

/** "Ends: never / on a date / after N payments" for a recurring series (ABA-1068). */
export function RecurringEndFields(props: Props) {
  const { endsMode, setEndsMode, endsDate, setEndsDate, endsCount, setEndsCount, minimumDate, countLabel } = props;
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [showPicker, setShowPicker] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{t('recurring.ends')}</Text>
      <View style={styles.row}>
        {MODES.map((mode) => (
          <TouchableOpacity
            key={mode}
            style={[styles.chip, endsMode === mode && styles.chipSelected]}
            onPress={() => setEndsMode(mode)}
          >
            <Text style={[styles.chipText, endsMode === mode && styles.chipTextSelected]}>{t(MODE_LABELS[mode])}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {endsMode === 'date' && (
        <>
          <TouchableOpacity style={styles.input} onPress={() => setShowPicker(true)}>
            <Text style={styles.inputText}>{formatDate(endsDate, undefined, getIntlLocale())}</Text>
          </TouchableOpacity>
          {showPicker && (
            <DatePicker
              value={endsDate}
              minimumDate={minimumDate}
              onChange={(picked) => {
                setShowPicker(Platform.OS === 'ios');
                if (picked) setEndsDate(picked);
              }}
            />
          )}
        </>
      )}
      {endsMode === 'count' && (
        <>
          <Text style={styles.hint}>{countLabel}</Text>
          <TextInput
            style={[styles.input, styles.inputText]}
            value={endsCount}
            onChangeText={setEndsCount}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="12"
            placeholderTextColor={theme.colors.textSecondary}
            accessibilityLabel={countLabel}
          />
        </>
      )}
      <Text style={styles.hint}>{t('recurring.installmentHint')}</Text>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    marginTop: theme.spacing[3],
    gap: theme.spacing[2],
  },
  label: {
    fontFamily: fontFamilies.medium,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  row: {
    flexDirection: 'row' as const,
    gap: theme.spacing[2],
  },
  chip: {
    flex: 1,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: theme.spacing[2.5],
    borderRadius: theme.borderRadius['2xl'],
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  chipSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
  chipTextSelected: {
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textInverse,
  },
  input: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2.5],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  inputText: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
  },
  hint: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    color: theme.colors.textSecondary,
  },
});
