import React, { useCallback, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/authStore';
import { usePurchaseRequestStore } from '@/stores/purchaseRequestStore';
import { useInboundReceiptStore } from '@/stores/inboundReceiptStore';
import { useDeveloperAppsStore } from '@/stores/developerAppsStore';
import { useSupportStore } from '@/stores/supportStore';
import { useTheme, useStyles, type Theme } from '@/theme';
import { SettingsProfileCard, SettingsLogoutButton } from './SettingsIdentity';
import { PendingSyncChip } from './PendingSyncChip';
import { shareApp } from '@/features/share/shareApp';
import { groupInOrder, SETTINGS_GROUP_LABEL_KEYS } from '@/features/settings/settingsGroups';
import { visiblePhoneHubRows } from '@/features/settings/settingsHubRows';

/**
 * The settings hub on a phone: one labelled card per group, in the order of
 * `SETTINGS_GROUPS`. The rows, their order and their gating live in
 * `settingsHubRows.ts` (and mirror the desktop registry); this file only draws them.
 *
 * It has ONE definition and both platform files import it - `SettingsIndexView`
 * (native) renders only this, and `SettingsIndexView.web` renders this below
 * `DESKTOP_MIN_WIDTH` and the two-pane shell at or above it. The pane/link
 * distinction the shell draws is a desktop-only idea and must never reach the phone.
 */
export function SettingsHubMobile() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { pendingCount, loadPendingCount } = usePurchaseRequestStore();

  useEffect(() => {
    loadPendingCount();
  }, [loadPendingCount]);

  // E-mail receipts (ABA-644): the row exists only while the server feature is on.
  const inboundMailOn = useInboundReceiptStore((s) => s.availability === 'available');
  useEffect(() => {
    void useInboundReceiptStore.getState().probe();
  }, []);

  // Developers / Connected apps (Public API): both rows exist only while PUBLIC_API_ENABLED is on,
  // learned the same way - a 404 from `/developer/apps` hides them.
  const publicApiOn = useDeveloperAppsStore((s) => s.availability === 'available');
  useEffect(() => {
    void useDeveloperAppsStore.getState().probe();
  }, []);

  // Unread developer replies: a dot on the "Write to the developer" row.
  const supportUnread = useSupportStore((s) => s.unreadCount > 0);
  // On focus, not mount: the settings tab stays mounted while a reply arrives.
  useFocusEffect(
    useCallback(() => {
      void useSupportStore.getState().refreshUnread();
    }, []),
  );

  const rows = visiblePhoneHubRows({ inboundMail: inboundMailOn, publicApi: publicApiOn });
  const groups = groupInOrder(rows);

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: theme.spacing[10] + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile header */}
        <SettingsProfileCard />

        {/* Pending-sync status: renders nothing on a synced account */}
        <PendingSyncChip />

        {/* Grouped rows */}
        {groups.map(({ group, items }) => (
          <View key={group} style={styles.group}>
            <Text style={styles.groupHeader} numberOfLines={1} accessibilityRole="header">
              {t(SETTINGS_GROUP_LABEL_KEYS[group])}
            </Text>
            <View style={styles.card}>
              {items.map((row, index) => (
                <React.Fragment key={row.key}>
                  <TouchableOpacity
                    style={styles.row}
                    onPress={
                      row.action === 'shareApp'
                        ? () => void shareApp(t)
                        : () => router.push(row.route as any)
                    }
                    activeOpacity={0.7}
                  >
                    <View style={styles.iconContainer}>
                      <Ionicons name={row.icon} size={20} color={row.iconColor || theme.colors.primary} />
                    </View>
                    <View style={styles.rowContent}>
                      <Text style={styles.rowLabel}>{t(row.labelKey)}</Text>
                      <Text style={styles.rowDescription} numberOfLines={1}>
                        {t(row.descriptionKey)}
                      </Text>
                    </View>
                    {row.key === 'support' && supportUnread && (
                      <View style={styles.dot} accessibilityLabel={t('support.unread')} />
                    )}
                    {row.key === 'purchaseRequests' && pendingCount > 0 && (
                      <View style={styles.badge}>
                        <Text style={styles.badgeText}>{pendingCount}</Text>
                      </View>
                    )}
                    <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
                  </TouchableOpacity>
                  {index < items.length - 1 && <View style={styles.divider} />}
                </React.Fragment>
              ))}
            </View>
          </View>
        ))}

        {/* Admin panel */}
        {user?.isAdmin && (
          <View style={styles.adminCard}>
            <TouchableOpacity
              style={styles.row}
              onPress={() => router.push('/admin' as any)}
              activeOpacity={0.7}
            >
              <View style={[styles.iconContainer, { backgroundColor: theme.colors.warning + '15' }]}>
                <Ionicons name="shield-checkmark-outline" size={20} color={theme.colors.warning} />
              </View>
              <View style={styles.rowContent}>
                <Text style={styles.rowLabel}>{t('admin.openPanel')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
            </TouchableOpacity>
          </View>
        )}

        {/* Logout */}
        <SettingsLogoutButton />
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: theme.spacing[4],
    paddingBottom: theme.spacing[10],
  },

  // The profile header and logout styles live in `SettingsIdentity.tsx` with
  // the JSX that uses them — the desktop shell's no-selection pane renders the
  // same two pieces.

  group: {
    marginBottom: theme.spacing[4],
  },
  groupHeader: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[2],
    marginLeft: theme.spacing[1],
    textTransform: 'uppercase' as const,
  },

  // Card
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
  },
  adminCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
  },

  // Row
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[1],
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary + '15',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  rowContent: {
    flex: 1,
    marginLeft: theme.spacing[3],
    marginRight: theme.spacing[2],
  },
  rowLabel: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  rowDescription: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: theme.spacing[2],
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    paddingHorizontal: theme.spacing[1],
    marginRight: theme.spacing[1],
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
    marginRight: theme.spacing[2],
  },
  badgeText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textInverse,
    fontFamily: theme.fonts.semiBold,
    fontSize: 11,
  },
});
