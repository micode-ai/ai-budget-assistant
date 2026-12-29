import type { ReactNode } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useStyles, type Theme } from '@/theme';

interface Props {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  /** The value: a text, or an input that fills the rest of the line. */
  children: ReactNode;
  /** Makes the whole row a button with a chevron. */
  onPress?: () => void;
  isLast?: boolean;
}

/** One line of a form card: icon, label, value on the right. */
export function FormRow({ icon, label, children, onPress, isLast = false }: Props) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const content = (
    <>
      <Ionicons name={icon} size={20} color={theme.colors.textSecondary} />
      <Text style={styles.label}>{label}</Text>
      {children}
      {onPress && <Ionicons name="chevron-forward" size={16} color={theme.colors.textSecondary} />}
    </>
  );
  const style = [styles.row, isLast && styles.rowLast];
  return onPress ? (
    <TouchableOpacity style={style} onPress={onPress} accessibilityRole="button">
      {content}
    </TouchableOpacity>
  ) : (
    <View style={style}>{content}</View>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    minHeight: 52,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  rowLast: { borderBottomWidth: 0 },
  label: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
});
