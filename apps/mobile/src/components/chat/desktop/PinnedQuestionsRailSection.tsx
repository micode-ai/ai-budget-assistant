import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme, type Theme } from '@/theme';
import { showAlert } from '@/utils/alert';
import { useChatPinsStore } from '@/stores/chatPinsStore';

/** "Pinned questions" group of the desktop conversation rail: click re-asks, the x unpins. */
export function PinnedQuestionsRailSection({ onSend }: { onSend: (text: string) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const pins = useChatPinsStore((s) => s.pins);
  const loaded = useChatPinsStore((s) => s.loaded);
  const load = useChatPinsStore((s) => s.load);
  const unpin = useChatPinsStore((s) => s.unpin);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  if (pins.length === 0) return null;

  return (
    <View>
      <Text style={styles.label}>{t('chat.pins.title')}</Text>
      {pins.map((p) => (
        <Pressable
          key={p.id}
          accessibilityRole="button"
          accessibilityLabel={p.text}
          onPress={() => onSend(p.text)}
          onHoverIn={() => setHovered(p.id)}
          onHoverOut={() => setHovered((h) => (h === p.id ? null : h))}
          style={[styles.row, hovered === p.id && styles.rowHover]}
        >
          <Ionicons name="pin" size={12} color={theme.colors.primary} />
          <Text style={styles.text} numberOfLines={2}>
            {p.text}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('chat.pins.unpin')}
            onPress={() => {
              void unpin(p.id).catch(() => showAlert(t('common.error'), t('errors.chatError')));
            }}
            hitSlop={8}
          >
            <Ionicons name="close" size={14} color={theme.colors.textSecondary} />
          </Pressable>
        </Pressable>
      ))}
      <View style={styles.divider} />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  label: {
    ...theme.textStyles.caption,
    color: theme.colors.textSecondary,
    paddingHorizontal: theme.spacing[3],
    paddingTop: theme.spacing[2],
    paddingBottom: theme.spacing[1],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
  },
  rowHover: { backgroundColor: theme.colors.surfaceSecondary },
  text: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary, flex: 1 },
  divider: { height: 1, backgroundColor: theme.colors.border, marginVertical: theme.spacing[2] },
});
