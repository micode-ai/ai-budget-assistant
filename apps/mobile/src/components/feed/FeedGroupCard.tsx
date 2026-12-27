import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { formatCurrency } from '@budget/shared-utils';
import { useAuthStore } from '@/stores/authStore';
import { useFamilyFeedStore } from '@/stores/familyFeedStore';
import { EmojiReactionBar } from './EmojiReactionBar';
import type { FeedGroup } from '@budget/shared-types';
import { fontFamilies } from '@/theme/typography';

// Per-type accent color (matches widget colors exactly)
const TYPE_COLOR: Record<string, string> = {
  expenses:                    '#EF4444',
  incomes:                     '#10B981',
  purchase_request_created:    '#F59E0B',
  purchase_request_approved:   '#10B981',
  purchase_request_purchased:  '#6366F1',
  purchase_request_rejected:   '#EF4444',
  ownership_transferred:       '#6366F1',
};

const TYPE_ICON: Record<string, React.ComponentProps<typeof Ionicons>['name']> = {
  expenses:                    'arrow-down-circle',
  incomes:                     'arrow-up-circle',
  purchase_request_created:    'cart-outline',
  purchase_request_approved:   'checkmark-circle',
  purchase_request_purchased:  'bag-check-outline',
  purchase_request_rejected:   'close-circle',
  ownership_transferred:       'key-outline',
};


function typeColor(t: string) {
  return TYPE_COLOR[t] ?? '#6B7280';
}
function typeIcon(t: string): React.ComponentProps<typeof Ionicons>['name'] {
  return TYPE_ICON[t] ?? 'ellipsis-horizontal';
}

interface Props {
  group: FeedGroup;
}

export function FeedGroupCard({ group }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const { react, removeReaction } = useFamilyFeedStore();
  const baseCurrency = useAuthStore((s) => s.user?.currencyCode) ?? 'USD';
  const [expanded, setExpanded] = useState(false);

  const color = typeColor(group.type);
  const icon  = typeIcon(group.type);
  const isPR  = group.type.startsWith('purchase_request');

  // Relative date label
  const today     = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const dateLabel = group.date === today
    ? t('familyFeed.today')
    : group.date === yesterday
    ? t('familyFeed.yesterday')
    : new Date(group.date + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  // Type pill label — for PRs, reflect current status directly in the pill
  const isHandover = group.type === 'ownership_transferred';
  const typeLabel = isHandover
    ? t('familyFeed.ownershipTransferred')
    : !isPR
    ? t(group.type === 'expenses' ? 'familyFeed.typeExpense' : 'familyFeed.typeIncome')
    : group.type === 'purchase_request_approved'
    ? t('familyFeed.purchaseApproved')
    : group.type === 'purchase_request_purchased'
    ? t('familyFeed.purchaseMade')
    : group.type === 'purchase_request_rejected'
    ? t('familyFeed.purchaseRejected')
    : t('familyFeed.purchaseShort');

  // Amount with sign
  const sign = group.type === 'expenses' ? '−' : group.type === 'incomes' ? '+' : '';
  const amountStr = group.totalAmount != null && group.currency
    ? `${sign}${formatCurrency(group.totalAmount, group.currency)}`
    : '';


  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.divider,
          borderLeftColor: color,
        },
      ]}
    >
      {/* ── Header: avatar + name/date + type pill ─────────────────── */}
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: color + '20' }]}>
          <Text style={[styles.avatarLetter, { color }]}>
            {group.userName.charAt(0).toUpperCase()}
          </Text>
        </View>

        <View style={styles.headerMeta}>
          <Text style={[styles.userName, { color: theme.colors.textPrimary }]} numberOfLines={1}>
            {group.userName}
          </Text>
          <Text style={[styles.dateText, { color: theme.colors.textTertiary }]}>
            {dateLabel}
          </Text>
        </View>

        {/* Type pill */}
        <View style={[styles.typePill, { backgroundColor: color + '18' }]}>
          <Ionicons name={icon} size={11} color={color} />
          <Text style={[styles.typePillText, { color }]}>{typeLabel}</Text>
        </View>
      </View>

      {/* ── Body ───────────────────────────────────────────────────── */}
      {isHandover ? (
        <View style={styles.body}>
          <Text style={[styles.singleLabel, { color: theme.colors.textSecondary }]}>
            {t('familyFeed.ownershipTransferredTo', { name: group.newOwnerName })}
          </Text>
        </View>
      ) : isPR && group.purchaseRequest ? (
        /* Purchase request card */
        <TouchableOpacity
          style={styles.body}
          onPress={() => router.push(`/purchase-requests/${group.purchaseRequest!.id}` as any)}
          activeOpacity={0.7}
        >
          <View style={styles.prRow}>
            <Text style={[styles.prTitle, { color: theme.colors.textPrimary }]} numberOfLines={2}>
              {group.purchaseRequest.title}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />
          </View>
          <Text style={[styles.prAmount, { color: theme.colors.textPrimary }]}>
            {formatCurrency(group.purchaseRequest.amount, group.purchaseRequest.currency)}
          </Text>
        </TouchableOpacity>
      ) : (
        /* Expense / income card */
        <View style={styles.body}>
          {/* Single item — whole block is tappable */}
          {group.count === 1 && group.eventIds?.length === 1 ? (
            <TouchableOpacity
              style={[styles.singleBlock, { backgroundColor: color + '0D' }]}
              onPress={() =>
                router.push(
                  (group.type === 'expenses'
                    ? `/expense/${group.eventIds![0]}`
                    : `/income/${group.eventIds![0]}`) as any,
                )
              }
              activeOpacity={0.7}
            >
              {amountStr ? (
                <Text style={[styles.amount, { color }]}>{amountStr}</Text>
              ) : null}
              <View style={styles.singleRow}>
                <Text style={[styles.singleLabel, { color: theme.colors.textSecondary }]}>
                  {t(group.type === 'expenses' ? 'familyFeed.typeExpense' : 'familyFeed.typeIncome')}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={color} />
              </View>
            </TouchableOpacity>
          ) : group.count && group.count > 1 ? (
            /* Multiple items → collapsible list */
            <>
              <TouchableOpacity
                style={styles.expandToggle}
                onPress={() => setExpanded((v) => !v)}
                activeOpacity={0.7}
              >
                <Text style={[styles.expandCount, { color: theme.colors.textSecondary }]}>
                  {t(group.type === 'expenses' ? 'familyFeed.expenses' : 'familyFeed.incomes', {
                    count: group.count,
                    amount: amountStr,
                  })}
                </Text>
                <Ionicons
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={theme.colors.textTertiary}
                />
              </TouchableOpacity>

              {expanded && group.eventIds && (
                <View style={styles.expandedList}>
                  {group.eventIds.map((eid, idx) => (
                    <TouchableOpacity
                      key={eid}
                      style={[
                        styles.expandedItem,
                        { borderTopColor: theme.colors.divider },
                      ]}
                      onPress={() =>
                        router.push(
                          (group.type === 'expenses'
                            ? `/expense/${eid}`
                            : `/income/${eid}`) as any,
                        )
                      }
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.expandedNum, { color }]}>
                        {idx + 1}
                      </Text>
                      <Text style={[styles.expandedLinkText, { color: theme.colors.textSecondary }]}>
                        {t(
                          group.type === 'expenses'
                            ? 'familyFeed.typeExpense'
                            : 'familyFeed.typeIncome',
                        )}
                      </Text>
                      <Ionicons name="chevron-forward" size={13} color={theme.colors.textTertiary} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </>
          ) : null}
        </View>
      )}

      {/* ── Reactions ──────────────────────────────────────────────── */}
      <EmojiReactionBar
        eventId={group.id}
        reactions={group.reactions}
        myReaction={group.myReaction}
        onReact={react}
        onRemove={removeReaction}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 10,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: 10,
    marginBottom: 6,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 14,
    fontFamily: fontFamilies.bold,
  },
  headerMeta: {
    flex: 1,
  },
  userName: {
    fontSize: 14,
    fontFamily: fontFamilies.semiBold,
  },
  dateText: {
    fontFamily: fontFamilies.regular,
    fontSize: 12,
    marginTop: 1,
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  typePillText: {
    fontSize: 11,
    fontFamily: fontFamilies.semiBold,
  },

  // Body (shared)
  body: {
    marginBottom: 6,
  },

  // Expense/income: amount
  amount: {
    fontSize: 18,
    fontFamily: fontFamilies.bold,
    letterSpacing: -0.2,
    marginBottom: 4,
  },

  // Single item: whole tappable block
  singleBlock: {
    borderRadius: 8,
    padding: 8,
    marginBottom: 2,
  },
  singleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  singleLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    flex: 1,
  },

  // Multi-item expand toggle
  expandToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  expandCount: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    flex: 1,
  },

  // Expanded item list
  expandedList: {
    marginTop: 8,
    gap: 0,
  },
  expandedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  expandedNum: {
    fontSize: 13,
    fontFamily: fontFamilies.bold,
    width: 18,
    textAlign: 'center',
  },
  expandedLinkText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    flex: 1,
  },

  // Purchase request body
  prRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginBottom: 4,
  },
  prTitle: {
    fontSize: 14,
    fontFamily: fontFamilies.semiBold,
    flex: 1,
    lineHeight: 18,
  },
  prAmount: {
    fontSize: 16,
    fontFamily: fontFamilies.bold,
  },
});
