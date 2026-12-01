import { View, Text, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useStyles, type Theme } from '@/theme';
import type { ChatSuggestion } from '@/features/chat/chatSuggestions';

interface Props {
  suggestions: ChatSuggestion[];
  onSelect: (text: string) => void;
}

/** Tappable starter questions; sends the translated question as a normal user message. */
export function ChatSuggestionChips({ suggestions, onSelect }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  if (suggestions.length === 0) return null;
  return (
    <View style={styles.row}>
      {suggestions.map((s) => (
        <TouchableOpacity
          key={s.id}
          style={styles.chip}
          accessibilityRole="button"
          onPress={() => onSelect(t(s.questionKey, s.params))}
        >
          <Text style={styles.text} numberOfLines={1}>
            {t(s.labelKey, s.params)}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[3],
  },
  chip: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2.5],
    borderRadius: theme.borderRadius['2xl'],
    borderWidth: 1,
    borderColor: theme.colors.border,
    maxWidth: '100%' as const,
  },
  text: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
});
