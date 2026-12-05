import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { Button } from './Button';

export interface ContextHintProps {
  /** One sentence. May name the user's own data (a category, a merchant), never a number about them. */
  text: string;
  actionLabel: string;
  /** Opens the existing confirm flow — a hint never changes data by itself. */
  onAction: () => void;
  /** Persists the ✕ (`useContextHintStore.dismiss`). Omitted for a permanent hint: no ✕ is drawn. */
  onDismiss?: () => void;
  /**
   * `'card'` — a bordered surface card (the desktop rail card style; the same card on the phone).
   * `'inline'` — a quiet row inside an existing card or menu, no border of its own.
   */
  variant?: 'card' | 'inline';
}

/**
 * The context-hint primitive: purely presentational — the caller decides (via `selectHint`) whether
 * a hint shows at all. One per screen.
 *
 * Phone: text above, the action below it. Desktop web (≥1024): text and action share a row; the ✕
 * gets a hover state like the rail's other cards.
 */
export function ContextHint({ text, actionLabel, onAction, onDismiss, variant = 'card' }: ContextHintProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const desktop = useIsDesktopWeb();
  const [dismissHovered, setDismissHovered] = useState(false);
  const inline = variant === 'inline';

  return (
    <View style={[inline ? styles.inline : styles.card, desktop ? styles.rowLayout : null]}>
      <View style={styles.header}>
        <Ionicons name="bulb-outline" size={18} color={theme.colors.textSecondary} />
        <Text style={inline ? styles.textInline : styles.text}>{text}</Text>
        {onDismiss && !desktop ? (
          <DismissButton
            onPress={onDismiss}
            label={t('contextHints.dismiss')}
            color={theme.colors.textTertiary}
            hovered={false}
            styles={styles}
          />
        ) : null}
      </View>
      <View style={desktop ? styles.actionsDesktop : styles.actions}>
        <Button label={actionLabel} onPress={onAction} variant="secondary" size="sm" />
        {onDismiss && desktop ? (
          <DismissButton
            onPress={onDismiss}
            label={t('contextHints.dismiss')}
            color={theme.colors.textTertiary}
            hovered={dismissHovered}
            onHover={setDismissHovered}
            styles={styles}
          />
        ) : null}
      </View>
    </View>
  );
}

function DismissButton({
  onPress,
  label,
  color,
  hovered,
  onHover,
  styles,
}: {
  onPress: () => void;
  label: string;
  color: string;
  hovered: boolean;
  onHover?: (v: boolean) => void;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={onHover ? () => onHover(true) : undefined}
      onHoverOut={onHover ? () => onHover(false) : undefined}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={[styles.dismiss, hovered ? styles.dismissHovered : null]}
    >
      <Ionicons name="close" size={18} color={color} />
    </Pressable>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing[4],
    gap: theme.spacing[3],
  },
  inline: {
    paddingVertical: theme.spacing[2],
    gap: theme.spacing[2],
  },
  rowLayout: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    flexWrap: 'wrap' as const,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing[2],
    flex: 1,
    minWidth: 0,
  },
  text: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
    flex: 1,
    minWidth: 0,
  },
  textInline: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    flex: 1,
    minWidth: 0,
  },
  actions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  actionsDesktop: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  dismiss: {
    padding: theme.spacing[1],
    borderRadius: theme.borderRadius.md,
  },
  dismissHovered: {
    backgroundColor: theme.colors.surfaceSecondary,
  },
});
