import { useEffect, useState } from 'react';
import { AppState, Platform, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';
import { useKeyboardHeight } from '@/hooks/useKeyboardHeight';
import { openNotificationData } from '@/services/notifications';
import { useCaptureToastStore } from '@/stores/captureToastStore';

const VISIBLE_MS = 7000;
/** Clears the tab bar; the bank's own banner is at the top. */
const BOTTOM_OFFSET = 76;

/** "Payment recorded" after a bank push became an expense (ABA-1127). Android only: nothing else captures. */
export function CaptureToast({ ready }: { ready: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const { last, count, clear } = useCaptureToastStore();
  const [active, setActive] = useState(AppState.currentState !== 'background');

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  // The time runs only while the message can be seen.
  const visible = ready && active && last !== null;
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(clear, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [visible, count, clear]);

  if (!visible || !last) return null;

  // Above an open keyboard too, or the message would come and go unseen behind it.
  const bottom = Math.max(insets.bottom + BOTTOM_OFFSET, keyboardHeight + insets.bottom + theme.spacing[3]);

  const open = () => {
    clear();
    if (count > 1) router.push('/(tabs)/expenses');
    else openNotificationData({ type: 'notification_capture', expenseId: last.expenseId, accountId: last.accountId });
  };

  return (
    <View style={[styles.wrap, { bottom }]} pointerEvents="box-none">
      <TouchableOpacity
        style={styles.toast}
        onPress={open}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLiveRegion="polite"
      >
        <Ionicons name="checkmark-circle" size={24} color={theme.colors.success} />
        <View style={styles.texts}>
          <Text style={styles.title}>
            {count > 1 ? t('autoCapture.recordedMany', { count }) : t('autoCapture.recorded')}
          </Text>
          <Text style={styles.label} numberOfLines={1}>
            {last.label}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  wrap: {
    position: 'absolute' as const,
    left: theme.spacing[4],
    right: theme.spacing[4],
    alignItems: 'center' as const,
  },
  toast: {
    width: '100%' as const,
    maxWidth: 480,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    padding: theme.spacing[4],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    ...theme.shadows.lg,
  },
  texts: {
    flex: 1,
  },
  title: {
    fontFamily: fontFamilies.semiBold,
    fontSize: 14,
    color: theme.colors.textPrimary,
  },
  label: {
    fontFamily: fontFamilies.regular,
    fontSize: 14,
    color: theme.colors.textSecondary,
  },
});
