import { View, Text, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface Props {
  title: string;
  hint?: string;
  /** The dropped file is being read. */
  busy?: boolean;
}

/**
 * Covers a drop target and says what letting go will do. While the drag is over it, it takes no
 * pointer events; while `busy` it does, so nothing underneath opens before the screen navigates.
 */
export function FileDropOverlay({ title, hint, busy }: Props) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={styles.overlay} pointerEvents={busy ? 'auto' : 'none'} accessibilityLiveRegion="polite">
      <View style={styles.box}>
        {busy ? (
          <ActivityIndicator size="large" color={theme.colors.primary} />
        ) : (
          <Ionicons name="cloud-upload-outline" size={40} color={theme.colors.primary} />
        )}
        <Text style={styles.title}>{title}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  overlay: {
    position: 'absolute' as const,
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    padding: theme.spacing[4],
    backgroundColor: theme.colors.overlay,
  },
  box: {
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    maxWidth: 420,
    padding: theme.spacing[6],
    borderWidth: 2,
    borderStyle: 'dashed' as const,
    borderColor: theme.colors.primary,
    borderRadius: theme.borderRadius.xl,
    backgroundColor: theme.colors.surface,
  },
  title: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 16,
    color: theme.colors.textPrimary,
    textAlign: 'center' as const,
  },
  hint: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
});
