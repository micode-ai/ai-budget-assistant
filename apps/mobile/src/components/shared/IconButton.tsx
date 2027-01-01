import React from 'react';
import { Platform, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';
import { ICON_BUTTON_TOUCH, iconButtonOverhang } from './iconButtonSize';

export interface IconButtonProps {
  icon: keyof typeof Ionicons.glyphMap;
  /** Required: an icon alone has no name for a screen reader. Pass translated text. */
  accessibilityLabel: string;
  onPress?: () => void;
  /** Diameter of the visible circle. The touch area never goes below 48. */
  size?: number;
  iconSize?: number;
  /** Icon colour. Defaults to the secondary text colour. */
  color?: string;
  /** Fill of the visible circle. Defaults to none. */
  backgroundColor?: string;
  /** Toggle state; leave undefined for a plain action. */
  pressed?: boolean;
  /** The button points at the page the user is on. */
  current?: boolean;
  disabled?: boolean;
  /** Pull the invisible margin out of the layout so the circle lines up with the content edge. */
  edge?: 'start' | 'end';
  /** Extra style of the visible circle (a ring, a wash). */
  circleStyle?: StyleProp<ViewStyle>;
  /** Drawn over the circle, e.g. an unread badge. */
  children?: React.ReactNode;
  testID?: string;
}

/**
 * The shared icon-only button (ABA-1128). The 48px touch area is a real box rather than a `hitSlop`:
 * neighbouring slops overlap, so the later button would take taps meant for the one before it.
 */
export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  size = 36,
  iconSize = 22,
  color,
  backgroundColor,
  pressed,
  current,
  disabled = false,
  edge,
  circleStyle,
  children,
  testID,
}: IconButtonProps) {
  const theme = useTheme();
  const overhang = -iconButtonOverhang(size);
  // `title` is the browser tooltip; react-native-web forwards it, RN's typings do not know it.
  const webProps = Platform.OS === 'web' ? { title: accessibilityLabel } : null;

  return (
    <TouchableOpacity
      {...webProps}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, selected: pressed }}
      aria-pressed={pressed}
      aria-current={current ? 'page' : undefined}
      testID={testID}
      style={{
        minWidth: ICON_BUTTON_TOUCH,
        minHeight: ICON_BUTTON_TOUCH,
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: edge === 'start' ? overhang : 0,
        marginRight: edge === 'end' ? overhang : 0,
      }}
    >
      <View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor,
          },
          circleStyle,
        ]}
      >
        <Ionicons
          name={icon}
          size={iconSize}
          color={disabled ? theme.colors.textTertiary : color ?? theme.colors.textSecondary}
        />
        {children}
      </View>
    </TouchableOpacity>
  );
}
