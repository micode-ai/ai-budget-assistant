import React from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from './Button';

export interface EmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  /** At most one action: an empty state points at the single next step. */
  action?: { label: string; onPress: () => void };
  /** The caller's container (card background, padding) — the component is layout only. */
  style?: StyleProp<ViewStyle>;
}

/**
 * The shared "nothing here yet" block (ABA-899): icon, title, optional body
 * and at most one action. Copy comes from the caller's i18n; this is layout
 * only. 190 local `empty*` styles existed when it was introduced — adopt it
 * where a screen is touched, no mass migration.
 */
export function EmptyState({ icon, title, body, action, style }: EmptyStateProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={[styles.root, style]}>
      <Ionicons name={icon} size={48} color={theme.colors.textTertiary} />
      <Text style={styles.title}>{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {action ? (
        <Button label={action.label} onPress={action.onPress} size="sm" style={styles.action} />
      ) : null}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  root: { alignItems: 'center' as const },
  title: {
    ...theme.textStyles.bodyLargeMedium,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[3],
    textAlign: 'center' as const,
  },
  body: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[1],
    textAlign: 'center' as const,
  },
  action: { marginTop: theme.spacing[4], paddingHorizontal: theme.spacing[5] },
});
