import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { formatComboForDisplay } from '@/features/shortcuts/shortcutCombo';
import { detectIsMac } from '@/features/shortcuts/detectIsMac';
import { COMMAND_PALETTE_COMBO } from '@/features/shortcuts/commandPalette';

interface TopBarSearchFieldProps {
  onOpen: () => void;
}

/**
 * The top bar's compact search "field", left of the account control. It is a button drawn as a
 * field: a click (or Enter/Space when tabbed to) opens the command palette, where the typing
 * happens. Deliberately not a real input that opens on focus: closing the palette's `Modal`
 * hands focus back to the element that opened it, which would reopen the palette at once.
 *
 * Sits on the accent-coloured bar, so every glyph is `textInverse` over the bar's own translucent
 * white wash (the same literal as its icon buttons).
 */
export function TopBarSearchField({ onOpen }: TopBarSearchFieldProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const isMac = useMemo(detectIsMac, []);
  const combo = formatComboForDisplay(COMMAND_PALETTE_COMBO, isMac);
  const label = t('featureCatalog.searchPlaceholder');

  return (
    <Pressable
      onPress={onOpen}
      style={styles.field}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${combo}`}
      // Web-only ARIA, forwarded to the DOM by react-native-web.
      aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
    >
      <Ionicons name="search-outline" size={16} color={theme.colors.textInverse} />
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <View style={[styles.kbd, { borderColor: theme.colors.textInverse }]}>
        <Text style={styles.kbdText}>{combo}</Text>
      </View>
    </Pressable>
  );
}

const createStyles = (theme: Theme) => ({
  field: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    height: 34,
    width: 280,
    // Shrinks before anything else in the bar does (the tabs and the account control do not):
    // at 1024 the label truncates rather than pushing the nav around.
    flexShrink: 1,
    minWidth: 120,
    paddingHorizontal: theme.spacing[3],
    marginRight: theme.spacing[2],
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  label: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textInverse,
    flex: 1,
    minWidth: 0,
  },
  kbd: {
    borderWidth: 1,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[1.5],
  },
  kbdText: {
    ...theme.textStyles.caption,
    color: theme.colors.textInverse,
  },
});
