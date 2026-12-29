import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { DatePicker } from '@/components/DatePicker';
import { formatDay, parseDay } from '@/features/utilities/billDates';
import type { UtilityReadingDraft } from '@/hooks/useUtilityReadingDraft';
import { getIntlLocale } from '@/i18n';
import { toDateInputValue } from '@/utils/dateInput';
import { useTheme, useStyles, type Theme } from '@/theme';

/** The period a bill covers, and the meter readings when a document gave them. */
export function BillPeriodFields({ draft }: { draft: UtilityReadingDraft }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [picking, setPicking] = useState<'periodStart' | 'periodEnd' | null>(null);
  const day = picking && draft[picking];
  const reading = (n: string) => Number(n).toLocaleString(getIntlLocale(), { maximumFractionDigits: 3 });

  return (
    <View>
      <Text style={styles.label}>{t('utilities.reading.period')}</Text>
      <View style={styles.row}>
        {(['periodStart', 'periodEnd'] as const).map((field) => {
          const label = t(`utilities.reading.${field}`);
          const text = draft[field] ? formatDay(draft[field]) : label;
          return (
            <Pressable
              key={field}
              style={styles.date}
              onPress={() => setPicking(picking === field ? null : field)}
              accessibilityRole="button"
              accessibilityLabel={`${label}: ${draft[field] ? text : t('vehicles.setDate')}`}
            >
              <Ionicons name="calendar-outline" size={16} color={theme.colors.textSecondary} />
              <Text style={draft[field] ? styles.value : styles.placeholder}>{text}</Text>
            </Pressable>
          );
        })}
        {!!(draft.periodStart || draft.periodEnd) && (
          <Pressable
            hitSlop={8}
            onPress={() => {
              setPicking(null);
              draft.setPeriod({ periodStart: '', periodEnd: '' });
            }}
            accessibilityRole="button"
            accessibilityLabel={t('vehicles.clearDate')}
          >
            <Ionicons name="close-circle" size={20} color={theme.colors.textTertiary} />
          </Pressable>
        )}
      </View>
      {picking && (
        <DatePicker
          value={day ? parseDay(day) : new Date()}
          onChange={(picked) => {
            // `=== 'ios'` so web and Android close on pick or dismiss.
            setPicking(Platform.OS === 'ios' ? picking : null);
            if (picked) draft.setPeriod({ [picking]: toDateInputValue(picked) });
          }}
        />
      )}
      {!!draft.meterFrom && !!draft.meterTo && (
        <Text style={styles.meter}>
          {t('utilities.reading.meter', { from: reading(draft.meterFrom), to: reading(draft.meterTo) })}
        </Text>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  label: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginBottom: theme.spacing[1.5] },
  row: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  date: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    minHeight: 44,
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  value: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary },
  placeholder: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  meter: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginTop: theme.spacing[1.5] },
});
