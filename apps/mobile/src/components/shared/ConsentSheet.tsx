import type { ComponentProps } from 'react';
import { View, Text, Pressable, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useStyles, type Theme } from '@/theme';

interface ConsentSheetProps {
  /** Desktop web (>= 1024): a centred dialog instead of a bottom sheet. */
  centered?: boolean;
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel: string;
  onSecondary: () => void;
  /** Scrim tap, back button or Esc. The caller decides which answer that is. */
  onDismiss: () => void;
  dismissLabel: string;
}

/** A question about sharing data: a bottom sheet on a phone, a centred dialog on desktop. */
export function ConsentSheet({
  centered = false,
  icon,
  title,
  body,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  onDismiss,
  dismissLabel,
}: ConsentSheetProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();

  return (
    <Modal visible transparent animationType={centered ? 'fade' : 'slide'} onRequestClose={onDismiss}>
      <View style={[styles.backdrop, centered && styles.backdropCentered]}>
        <Pressable
          style={styles.scrim}
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel={dismissLabel}
        />
        {/* Edge-to-edge: the system nav bar overlays this window, so the sheet clears it (ABA-483). */}
        <View
          style={[styles.sheet, centered ? styles.dialog : { paddingBottom: theme.spacing[8] + insets.bottom }]}
          accessibilityViewIsModal
        >
          {!centered && <View style={styles.handle} />}
          <View style={styles.titleRow}>
            <Ionicons name={icon} size={22} color={theme.colors.primary} />
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
          </View>
          <Text style={styles.body}>{body}</Text>
          <View style={styles.actions}>
            <Pressable onPress={onSecondary} accessibilityRole="button" style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonText}>{secondaryLabel}</Text>
            </Pressable>
            <Pressable onPress={onPrimary} accessibilityRole="button" style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>{primaryLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  backdrop: {
    flex: 1 as const,
    justifyContent: 'flex-end' as const,
  },
  backdropCentered: {
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  scrim: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    paddingHorizontal: theme.spacing[5],
    paddingTop: theme.spacing[3],
  },
  dialog: {
    width: 480,
    maxWidth: '90%' as const,
    borderRadius: theme.borderRadius.xl,
    paddingTop: theme.spacing[5],
    paddingBottom: theme.spacing[5],
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.border,
    alignSelf: 'center' as const,
    marginBottom: theme.spacing[4],
  },
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[2],
  },
  title: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    flex: 1 as const,
  },
  body: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[5],
    lineHeight: 21,
  },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[3],
  },
  secondaryButton: {
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
  },
  secondaryButtonText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textSecondary,
  },
  primaryButton: {
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[5],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
  },
  primaryButtonText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textInverse,
    fontFamily: theme.fonts.semiBold,
  },
});
