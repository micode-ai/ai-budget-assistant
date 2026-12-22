import { useState } from 'react';
import { Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@budget/shared-utils';
import { DatePicker } from '@/components/DatePicker';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface Props {
  isPrivate: boolean;
  /** `YYYY-MM-DD`, or null to stay private until switched off. */
  privateUntil: string | null;
  onChange: (isPrivate: boolean, privateUntil: string | null) => void;
}

/** The "hide from others" switch and its optional reveal date. */
export function PrivateExpenseField({ isPrivate, privateUntil, onChange }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [showPicker, setShowPicker] = useState(false);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const until = privateUntil ? fromDateInputValue(privateUntil.slice(0, 10), new Date()) : null;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Ionicons name="eye-off-outline" size={20} color={theme.colors.textSecondary} />
        <Text style={styles.label}>{t('privateExpense.toggle')}</Text>
        <Switch
          value={isPrivate}
          onValueChange={(on) => onChange(on, on ? privateUntil : null)}
          accessibilityLabel={t('privateExpense.toggle')}
        />
      </View>
      {isPrivate && (
        <>
          <Text style={styles.hint}>{t('privateExpense.hint')}</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={styles.dateButton}
              onPress={() => setShowPicker(true)}
              accessibilityRole="button"
            >
              <Text style={styles.label}>
                {until
                  ? t('privateExpense.revealOn', { date: formatDate(until, undefined, getIntlLocale()) })
                  : t('privateExpense.revealSet')}
              </Text>
            </TouchableOpacity>
            {until && (
              <TouchableOpacity
                onPress={() => onChange(true, null)}
                accessibilityRole="button"
                accessibilityLabel={t('privateExpense.revealClear')}
                hitSlop={10}
              >
                <Ionicons name="close-circle" size={20} color={theme.colors.textTertiary} />
              </TouchableOpacity>
            )}
          </View>
          {showPicker && (
            <DatePicker
              value={until ?? tomorrow}
              minimumDate={tomorrow}
              onChange={(date) => {
                setShowPicker(false);
                if (date) onChange(true, toDateInputValue(date));
              }}
            />
          )}
        </>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  container: { marginBottom: theme.spacing[4], gap: theme.spacing[2] },
  row: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  label: {
    flex: 1,
    fontSize: 15,
    fontFamily: fontFamilies.medium,
    color: theme.colors.textPrimary,
  },
  hint: { fontSize: 13, fontFamily: fontFamilies.regular, color: theme.colors.textSecondary },
  dateButton: { flex: 1, paddingVertical: theme.spacing[2] },
});
