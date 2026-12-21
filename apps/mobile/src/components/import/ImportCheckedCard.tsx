import React from 'react';
import { View, Text, Switch } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';

interface Props {
  /** Existing entries the statement confirms. */
  confirmedCount: number;
  value: boolean;
  onChange: (value: boolean) => void;
}

/** Preview switch: tick the confirmed entries and the imported rows as checked. */
export default function ImportCheckedCard({ confirmedCount, value, onChange }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.card}>
      <View style={styles.text}>
        {confirmedCount > 0 && (
          <Text style={styles.title}>{t('bankImport.checked.confirmed', { count: confirmedCount })}</Text>
        )}
        <Text style={styles.hint}>{t('bankImport.checked.toggle')}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: theme.colors.primary, false: theme.colors.border }}
        accessibilityLabel={t('bankImport.checked.toggle')}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  text: { flex: 1 },
  title: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  hint: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
});
