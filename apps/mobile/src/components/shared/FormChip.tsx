import { Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface Props {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  selected?: boolean;
  disabled?: boolean;
  /** `checkbox` toggles on its own, `radio` is one of a group, `button` opens or adds something. */
  role?: 'checkbox' | 'radio' | 'button';
  onPress: () => void;
}

/** The one chip of the expense edit form: whom a cost concerns, its kind, and what can be added. */
export function FormChip({ label, icon, selected = false, disabled = false, role = 'button', onPress }: Props) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const ink = selected ? theme.colors.textInverse : theme.colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={role}
      accessibilityState={
        role === 'checkbox' ? { checked: selected, disabled } : role === 'radio' ? { selected, disabled } : { disabled }
      }
      style={[styles.chip, selected && styles.chipSelected, disabled && styles.chipDisabled]}
    >
      {icon && <Ionicons name={icon} size={16} color={selected ? ink : theme.colors.textSecondary} />}
      <Text numberOfLines={1} style={[styles.text, { color: ink }, selected && styles.textSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) => ({
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    minHeight: 44,
    maxWidth: 240,
    paddingHorizontal: theme.spacing[3.5],
    borderRadius: theme.borderRadius.full,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipDisabled: { opacity: 0.5 },
  text: { ...theme.textStyles.bodySm, flexShrink: 1 },
  textSelected: { fontFamily: fontFamilies.semiBold },
});
