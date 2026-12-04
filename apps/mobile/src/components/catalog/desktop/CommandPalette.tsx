import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { DesktopDialogFrame } from '@/components/DesktopDialogFrame';
import { useFeatureCatalog } from '@/features/catalog/useFeatureCatalog';
import {
  buildPaletteItems,
  movePaletteIndex,
  paletteEnterAction,
  paletteItemKey,
  type PaletteAction,
  type PaletteItem,
} from '@/features/catalog/paletteNavigation';
import { chatPrefillHref } from '@/features/chat/chatPrefill';
import { shareApp } from '@/features/share/shareApp';
import { useShortcutScope } from '@/hooks/useDesktopShortcuts';
import { FeatureTile } from '../FeatureTile';
import { useDesktopSettingsSearchItems } from './useDesktopSettingsSearchItems';

const TITLE_ID = 'command-palette-title';

interface CommandPaletteProps {
  onClose: () => void;
}

/**
 * The desktop command palette (Ctrl/Cmd+K, or a click on the top bar's search field). The same
 * search as the phone's catalog — `useFeatureCatalog` with the desktop settings registry — drawn
 * as one keyboard list: ↑/↓ move the highlight (wrapping), Enter opens it, and the last row is
 * always "Ask the assistant", so a miss still goes somewhere. An empty query offers the whole
 * catalog.
 *
 * Mounted only while open (by `WebShell.web.tsx`'s `DesktopShell`), so the catalog's probes and
 * store subscriptions run only then. `Esc` and the focus trap are RN `Modal`'s, through
 * `DesktopDialogFrame` — no `Esc` binding is registered (desktop-keyboard-shortcuts invariant).
 * Arrow keys and Enter are read from the field's own `onKeyPress`: the global shortcut listener
 * treats the field as an editable target and stays out of the way.
 */
export function CommandPalette({ onClose }: CommandPaletteProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const settings = useDesktopSettingsSearchItems();
  const catalog = useFeatureCatalog({ query, settings });

  const items = useMemo(
    () => buildPaletteItems({ query, featureResults: catalog.featureResults, results: catalog.results }),
    [query, catalog.featureResults, catalog.results]
  );

  // Everything the screens behind bound (the table's `Enter`/arrows, `n`, `?`, `h`) is silenced
  // while the palette is open — wherever focus is inside it. Without this, Enter on a tabbed-to
  // row opened the row AND the transactions table's cursor row underneath. Esc is RN `Modal`'s.
  useShortcutScope();

  // A new query starts from the top result.
  useEffect(() => setActive(0), [query]);
  // And the highlight never points past the end: results can change without the query changing
  // (help content or a flag probe arriving), and Enter must not land on nothing.
  const activeIndex = items.length === 0 ? -1 : Math.min(Math.max(active, 0), items.length - 1);

  // Keep the highlighted row in view while arrowing through a list taller than the panel. On web a
  // View's ref is its DOM node; `scrollIntoView` scrolls only the nearest scroller (the list).
  const rowRefs = useRef<Record<number, unknown>>({});
  useEffect(() => {
    const node = rowRefs.current[activeIndex] as { scrollIntoView?: (opts: { block: string }) => void } | undefined;
    node?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex]);

  const run = useCallback(
    (action: PaletteAction | null) => {
      if (!action) return;
      onClose();
      if (action.kind === 'route') router.push(action.href as never);
      else if (action.kind === 'ask') router.push(chatPrefillHref(action.query) as never);
      else void shareApp(t);
    },
    [onClose, t]
  );

  const onKeyPress = (e: NativeSyntheticEvent<TextInputKeyPressEventData & { isComposing?: boolean }>) => {
    const { key } = e.nativeEvent;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      // Otherwise the caret jumps to the start/end of the field.
      e.preventDefault();
      setActive(movePaletteIndex(activeIndex, key === 'ArrowDown' ? 1 : -1, items.length));
    } else if (key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      run(paletteEnterAction(items, activeIndex));
    }
  };

  const rowProps = (index: number) => ({
    ref: (node: unknown) => {
      rowRefs.current[index] = node;
    },
    style: [styles.rowWrap, index === activeIndex && styles.rowActive],
  });

  const renderRow = (item: PaletteItem, index: number) => {
    const isActive = index === activeIndex;
    const activate = () => run(paletteEnterAction(items, index));
    if (item.kind === 'feature') {
      return (
        <View {...rowProps(index)}>
          <FeatureTile tile={item.tile} onPress={activate} />
        </View>
      );
    }
    let icon: React.ComponentProps<typeof Ionicons>['name'];
    let title: string;
    let description: string | undefined;
    switch (item.kind) {
      case 'setting':
        icon = 'settings-outline';
        title = item.item.label;
        description = item.item.description;
        break;
      case 'help':
        icon = 'help-circle-outline';
        title = item.result.section.title;
        description =
          item.result.tier === 'body' && item.result.snippet ? item.result.snippet : item.result.section.description;
        break;
      case 'ask':
        icon = 'chatbubbles-outline';
        title = t('featureCatalog.askAssistant', { query: item.query });
        break;
      case 'browse':
        icon = 'grid-outline';
        title = t('featureCatalog.browseAll');
        break;
    }
    return (
      <View {...rowProps(index)}>
        <Pressable
          style={styles.row}
          onPress={activate}
          accessibilityRole="button"
          accessibilityState={{ selected: isActive }}
        >
          <Ionicons name={icon} size={20} color={theme.colors.primary} />
          <View style={styles.rowBody}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              {title}
            </Text>
            {description ? (
              <Text style={styles.rowDescription} numberOfLines={1}>
                {description}
              </Text>
            ) : null}
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
        </Pressable>
      </View>
    );
  };

  // Section headers sit before the first row of each kind, as on the phone.
  const headerFor = (item: PaletteItem, prev: PaletteItem | undefined): string | null => {
    if (prev?.kind === item.kind) return null;
    if (item.kind === 'feature') return t('featureCatalog.results.features');
    if (item.kind === 'setting') return t('featureCatalog.results.settings');
    if (item.kind === 'help') return t('featureCatalog.results.help');
    return null;
  };

  return (
    <DesktopDialogFrame title={t('featureCatalog.title')} titleId={TITLE_ID} onRequestClose={onClose} width={640} height="auto">
      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={theme.colors.textTertiary} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            onKeyPress={onKeyPress}
            placeholder={t('featureCatalog.searchPlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            accessibilityLabel={t('featureCatalog.searchPlaceholder')}
          />
        </View>
      </View>
      {catalog.isSearching && !catalog.hasResults && <Text style={styles.empty}>{t('featureCatalog.empty')}</Text>}
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
        {items.map((item, index) => {
          const header = headerFor(item, items[index - 1]);
          return (
            <React.Fragment key={paletteItemKey(item)}>
              {header && (
                <Text style={styles.sectionHeader} accessibilityRole="header">
                  {header}
                </Text>
              )}
              {renderRow(item, index)}
            </React.Fragment>
          );
        })}
      </ScrollView>
    </DesktopDialogFrame>
  );
}

const createStyles = (theme: Theme) => ({
  searchWrap: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
    paddingBottom: theme.spacing[2],
  },
  searchBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    height: 44,
    gap: theme.spacing[2],
  },
  searchInput: {
    flex: 1,
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  empty: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
  },
  list: { flexShrink: 1, maxHeight: 480 },
  listContent: { paddingBottom: theme.spacing[3] },
  sectionHeader: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[3],
    paddingBottom: theme.spacing[1],
  },
  // The highlight is a wash of the page colour plus an accent bar at the left edge: text tokens on
  // `background` are contrast-tested, and the bar keeps the active row findable on any accent.
  rowWrap: {
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  rowActive: {
    backgroundColor: theme.colors.background,
    borderLeftColor: theme.colors.primary,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[2.5],
    paddingHorizontal: theme.spacing[4],
  },
  rowBody: { flex: 1 },
  rowTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  rowDescription: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
});
