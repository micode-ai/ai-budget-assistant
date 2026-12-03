import { useEffect } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme, type Theme } from '@/theme';
import { showAlert } from '@/utils/alert';
import { useChatPinsStore } from '@/stores/chatPinsStore';

interface Props {
  /** Re-sends the stored text as a NEW user message — never a stored answer. */
  onSelect: (text: string) => void;
  disabled?: boolean;
}

/** Chips row of the user's pinned questions, above the composer. Long-press removes. */
export function ChatPinnedChips({ onSelect, disabled }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const pins = useChatPinsStore((s) => s.pins);
  const loaded = useChatPinsStore((s) => s.loaded);
  const load = useChatPinsStore((s) => s.load);
  const unpin = useChatPinsStore((s) => s.unpin);

  useEffect(() => {
    if (!loaded) void load();
  }, [loaded, load]);

  if (pins.length === 0) return null;

  const confirmUnpin = (id: string) =>
    showAlert(t('chat.pins.unpinTitle'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('chat.pins.unpin'),
        style: 'destructive',
        onPress: () => {
          void unpin(id).catch(() => showAlert(t('common.error'), t('errors.chatError')));
        },
      },
    ]);

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {pins.map((p) => (
          <TouchableOpacity
            key={p.id}
            style={[styles.chip, disabled && styles.disabled]}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={p.text}
            accessibilityHint={t('chat.pins.chipHint')}
            onPress={() => onSelect(p.text)}
            onLongPress={() => confirmUnpin(p.id)}
            delayLongPress={400}
          >
            <Ionicons name="pin" size={12} color={theme.colors.primary} />
            <Text style={styles.text} numberOfLines={1}>
              {p.text}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  wrap: { paddingTop: theme.spacing[2] },
  row: { gap: theme.spacing[2], paddingHorizontal: theme.spacing[4] },
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    maxWidth: 240,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius['2xl'],
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  disabled: { opacity: 0.5 },
  text: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary, flexShrink: 1 },
});
