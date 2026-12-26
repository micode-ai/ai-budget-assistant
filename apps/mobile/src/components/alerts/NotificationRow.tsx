import { View, Text, TouchableOpacity } from 'react-native';
import type { UserNotification } from '@budget/shared-types';
import { useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { AMOUNT_MASK } from '@budget/shared-utils';
import { usePrivacyMasked } from '@/stores/privacyStore';

/** The text was built on the server, so privacy mode masks every number here but percentages. */
const NUMBERS = /\d+(?:[.,\s]\d+)*%?/g;

/** One history entry, drawn the same on the `/alerts` screen and in the desktop bell panel. */
export function NotificationRow({
  notification,
  onPress,
}: {
  notification: UserNotification;
  onPress: () => void;
}) {
  const styles = useStyles(createStyles);
  const unread = !notification.readAt;
  const masked = usePrivacyMasked();
  const show = (text: string) => (masked ? text.replace(NUMBERS, (n) => (n.endsWith('%') ? n : AMOUNT_MASK)) : text);

  return (
    <TouchableOpacity
      style={[styles.row, unread && styles.rowUnread]}
      activeOpacity={0.7}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={styles.text}>
        <Text style={styles.title}>{show(notification.title)}</Text>
        {notification.body.length > 0 && <Text style={styles.body}>{show(notification.body)}</Text>}
        <Text style={styles.date}>
          {new Date(notification.createdAt).toLocaleString(getIntlLocale(), {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3],
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
  },
  rowUnread: {
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.primary,
  },
  text: {
    gap: theme.spacing[0.5],
  },
  title: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  body: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  date: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
});
