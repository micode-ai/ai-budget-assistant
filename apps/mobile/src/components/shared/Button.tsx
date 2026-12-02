import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useStyles, type Theme } from '@/theme';
import { buttonColors, type ButtonVariant } from './buttonColors';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** md is 48px tall (the app's main action size), sm 36px with a hitSlop up to 44. */
  size?: 'md' | 'sm';
  disabled?: boolean;
  /** Shows a spinner in place of the label and blocks presses. */
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Layout only (flex, margins, alignSelf) — colours come from the variant. */
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * The shared action button (ABA-899). One radius, one height per size and
 * themed, contrast-checked colours (`buttonColors`), replacing the per-screen
 * copies — 101 local button styles at the time, with four paddings and two
 * radii between them. Adopt it in new screens and in screens a task already
 * touches; there is deliberately no mass migration.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  style,
  accessibilityLabel,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const inactive = disabled || loading;
  const c = buttonColors(variant, disabled, theme.colors);
  const small = size === 'sm';

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={inactive}
      activeOpacity={0.8}
      hitSlop={small ? 4 : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      testID={testID}
      style={[
        styles.base,
        small ? styles.sm : styles.md,
        { backgroundColor: c.background, borderColor: c.border },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.foreground} size="small" />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons name={icon} size={small ? 16 : 18} color={c.foreground} /> : null}
          <Text numberOfLines={1} style={[small ? styles.labelSm : styles.labelMd, { color: c.foreground }]}>
            {label}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const createStyles = (theme: Theme) => ({
  base: {
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1.5,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingHorizontal: theme.spacing[4],
  },
  md: { minHeight: 48 },
  sm: { minHeight: 36, paddingHorizontal: theme.spacing[3] },
  content: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  labelMd: { ...theme.textStyles.bodyLargeSemiBold },
  labelSm: { ...theme.textStyles.bodySmMedium, fontFamily: theme.fonts.semiBold },
});
