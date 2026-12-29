import { Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { getIntlLocale } from '@/i18n';
import { useTheme, useStyles, type Theme } from '@/theme';

function countryDisplayName(code: string): string {
  try {
    return new Intl.DisplayNames([getIntlLocale()], { type: 'region' }).of(code) || code;
  } catch {
    return code;
  }
}

interface Props {
  /** Set while a remembered travel currency is preselected. */
  remembered: string | null;
  baseCurrency: string;
  onUndoRemembered: () => void;
  suggestion: { countryCode: string; currency: string } | null | undefined;
  onAccept: () => void;
  onDismiss: () => void;
}

/** The local-currency nudge under the amount: "Using CZK" to undo, or "In Czechia? Use CZK". */
export function TravelCurrencyChips(props: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { remembered, suggestion } = props;
  const icon = <Ionicons name="airplane-outline" size={16} color={theme.colors.primary} />;
  return (
    <>
      {remembered && (
        <TouchableOpacity style={styles.chip} onPress={props.onUndoRemembered} accessibilityRole="button">
          {icon}
          <Text style={styles.text}>
            {t('travelCurrency.using', { currency: remembered, base: props.baseCurrency })}
          </Text>
        </TouchableOpacity>
      )}
      {suggestion && (
        <View style={styles.chip}>
          <TouchableOpacity style={styles.main} onPress={props.onAccept} accessibilityRole="button">
            {icon}
            <Text style={styles.text}>
              {t('travelCurrency.prompt', {
                country: countryDisplayName(suggestion.countryCode),
                currency: suggestion.currency,
              })}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={props.onDismiss}
            accessibilityRole="button"
            accessibilityLabel={t('travelCurrency.dismiss', { country: countryDisplayName(suggestion.countryCode) })}
            hitSlop={8}
          >
            <Ionicons name="close" size={16} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        </View>
      )}
    </>
  );
}

const createStyles = (theme: Theme) => ({
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  main: { flex: 1, flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  text: { ...theme.textStyles.bodySm, flex: 1, color: theme.colors.textPrimary },
});
