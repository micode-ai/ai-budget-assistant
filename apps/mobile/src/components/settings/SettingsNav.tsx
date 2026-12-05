import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useInboundReceiptStore } from '@/stores/inboundReceiptStore';
import { useDeveloperAppsStore } from '@/stores/developerAppsStore';
import { useSupportStore } from '@/stores/supportStore';
import { shareApp } from '@/features/share/shareApp';
import { SETTINGS_NAV_WIDTH } from '@/components/webLayout.constants';
import { SETTINGS_GROUP_LABEL_KEYS, groupInOrder } from '@/features/settings/settingsGroups';
import {
  isCurrentSelection,
  isLinkEntry,
  visibleSettingsEntries,
  type SettingsEntry,
  type SettingsEntryKey,
} from '@/features/settings/settingsRegistry';

interface Props {
  /** The pane currently open, if any. A link key is never passed here. */
  selectedKey?: SettingsEntryKey;
  isAdmin: boolean;
}

/**
 * The shell's left pane: every settings destination, in groups under headers.
 *
 * Group order and membership come from the registry (`settingsGroups.ts`), the
 * same source the phone hub uses. Panes and links mix within a group; the
 * outbound arrow on a link row is what says it leaves settings rather than
 * opening beside the list.
 *
 * **No scroller of its own.** It lives inside the shell's single page scroll,
 * as the dashboard's rail does.
 */
export function SettingsNav({ selectedKey, isAdmin }: Props) {
  const styles = useStyles(createStyles);
  const inboundMail = useInboundReceiptStore((s) => s.availability === 'available');
  // Learn whether the e-mail receipts feature is on (a 404 hides its row).
  useEffect(() => {
    void useInboundReceiptStore.getState().probe();
  }, []);
  // Developers / Connected apps: hidden while PUBLIC_API_ENABLED is off (a 404 hides them).
  const publicApi = useDeveloperAppsStore((s) => s.availability === 'available');
  useEffect(() => {
    void useDeveloperAppsStore.getState().probe();
  }, []);
  // Unread developer replies: a dot on the "Write to the developer" row.
  const supportUnread = useSupportStore((s) => s.unreadCount > 0);
  useEffect(() => {
    void useSupportStore.getState().refreshUnread();
  }, []);
  const entries = visibleSettingsEntries(isAdmin, { inboundMail, publicApi });
  const { t } = useTranslation();

  const renderRow = (entry: SettingsEntry) => (
    <SettingsNavRow
      key={entry.key}
      entry={entry}
      selected={isCurrentSelection(entry, selectedKey)}
      dot={entry.key === 'support' && supportUnread}
    />
  );

  return (
    <View style={styles.nav}>
      {groupInOrder(entries).map(({ group, items }) => (
        <View key={group}>
          <Text style={styles.groupHeader} numberOfLines={1} accessibilityRole="header">
            {t(SETTINGS_GROUP_LABEL_KEYS[group])}
          </Text>
          {items.map(renderRow)}
        </View>
      ))}
    </View>
  );
}

function SettingsNavRow({
  entry,
  selected,
  dot,
}: {
  entry: SettingsEntry;
  selected: boolean;
  /** An unread marker with no count (support replies). */
  dot?: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      // Selecting the pane you are already on does nothing: `router.push` would
      // stack a second copy of the screen rather than no-op, and the two would
      // then hold separate state. This is the same `selected` that paints the
      // row below, so the row that looks current is exactly the row that is
      // inert — one variable, not a convention two places have to keep.
      onPress={
        entry.action === 'shareApp'
          ? () => void shareApp(t)
          : selected
            ? undefined
            : () => router.push(entry.route as never)
      }
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.row, hovered && styles.rowHovered, selected && styles.rowSelected]}
    >
      <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={1}>
        {t(entry.labelKey)}
      </Text>
      {dot && <View style={styles.dot} accessibilityLabel={t('support.unread')} />}
      {isLinkEntry(entry) && (
        // The outbound arrow is half the pane/link mechanism — it is what says
        // this row leaves settings rather than opening beside the list.
        <Ionicons
          name={entry.action === 'shareApp' ? 'share-social-outline' : 'open-outline'}
          size={14}
          color={theme.colors.textTertiary}
        />
      )}
    </Pressable>
  );
}

const createStyles = (theme: Theme) => ({
  nav: {
    width: SETTINGS_NAV_WIDTH,
    flexShrink: 0,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[3],
    borderRightWidth: 1,
    borderRightColor: theme.colors.borderLight,
    // Paints its own ground: a transparent tree shows React Navigation's
    // rgb(242,242,242) default through it, which is light grey under
    // dark-theme text.
    backgroundColor: theme.colors.surface,
  },
  groupHeader: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    textTransform: 'uppercase' as const,
    marginTop: theme.spacing[3],
    marginBottom: theme.spacing[1],
    paddingHorizontal: theme.spacing[3],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
  },
  rowHovered: {
    backgroundColor: theme.colors.surfaceSecondary,
  },
  rowSelected: {
    backgroundColor: theme.colors.primary + '15',
  },
  label: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  labelSelected: {
    color: theme.colors.primary,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
  },
});
