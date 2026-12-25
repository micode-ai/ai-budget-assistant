import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { BillChecklistItem, CloseOutDuplicateGroup } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { recordBill } from '@/features/analytics/recordBill';
import { getIntlLocale } from '@/i18n';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import { showAlert } from '@/utils/alert';
import { fromDateInputValue } from '@/utils/dateInput';

function formatDay(day: string): string {
  const date = fromDateInputValue(day, new Date());
  return date ? date.toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short' }) : day;
}

/** The records behind "Possible duplicates": each opens, and a group can be kept as separate purchases. */
export function DuplicateGroups({ groups, onChanged }: { groups: CloseOutDuplicateGroup[]; onChanged: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const [saving, setSaving] = useState<string | null>(null);

  const keep = async (group: CloseOutDuplicateGroup) => {
    setSaving(group.key);
    try {
      await api.keepCloseOutDuplicates(group.items.map((i) => i.expenseId));
      onChanged();
    } catch (e) {
      console.warn('[close-out] keep duplicates failed', e);
      showAlert(t('common.error'), t('errors.unknown'));
    } finally {
      setSaving(null);
    }
  };

  return (
    <View style={styles.details}>
      {canEdit && <Text style={styles.meta}>{t('closeOut.duplicatesHint')}</Text>}
      {groups.map((group) => (
        <View key={group.key} style={styles.group}>
          <View style={styles.line}>
            <Text style={styles.title} numberOfLines={2}>{group.label}</Text>
            <Text style={styles.title}>{formatCurrency(group.amount, group.currencyCode)}</Text>
          </View>
          <Text style={styles.meta}>{formatDay(group.date)}</Text>
          {group.items.map((item) => (
            <TouchableOpacity
              key={item.expenseId}
              style={styles.record}
              onPress={() => router.push(`/expense/${item.expenseId}` as never)}
              accessibilityRole="button"
            >
              <Text style={styles.recordText} numberOfLines={2}>
                {t('closeOut.addedBy', {
                  name: item.authorName,
                  when: new Date(item.createdAt).toLocaleString(getIntlLocale(), {
                    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                  }),
                  interpolation: { escapeValue: false },
                })}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
            </TouchableOpacity>
          ))}
          {canEdit && (
            <Button
              label={t('closeOut.notDuplicates')}
              size="sm"
              variant="secondary"
              onPress={() => void keep(group)}
              loading={saving === group.key}
              disabled={saving !== null}
              style={styles.action}
            />
          )}
        </View>
      ))}
    </View>
  );
}

/** The bills behind "Recurring bills not logged yet": a row opens the last payment, Record adds this month's. */
export function MissingRecurring({ bills, currencyCode }: { bills: BillChecklistItem[]; currencyCode: string }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());

  return (
    <View style={styles.details}>
      {bills.map((bill) => {
        const prefill = bill.recordPrefill;
        const overdue = bill.status === 'overdue';
        return (
          <View key={bill.key} style={[styles.group, styles.line]}>
            <TouchableOpacity
              style={styles.bill}
              onPress={() => router.push(bill.route as never)}
              accessibilityRole="button"
            >
              <Text style={styles.title} numberOfLines={2}>{bill.label}</Text>
              <Text style={[styles.meta, overdue && styles.overdue]}>
                {overdue ? `${t('analytics.billsOverdue')} · ` : ''}
                {formatDay(bill.dueDate)}
                {' · '}
                {prefill ? formatCurrency(prefill.amount, prefill.currencyCode) : formatCurrency(bill.amount, currencyCode)}
              </Text>
            </TouchableOpacity>
            {canEdit && prefill && (
              <Button
                label={t('analytics.billsRecord')}
                size="sm"
                variant="secondary"
                onPress={() => recordBill(prefill)}
                accessibilityLabel={`${t('analytics.billsRecord')} ${bill.label}`}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  details: { gap: theme.spacing[3], paddingHorizontal: theme.spacing[4], paddingBottom: theme.spacing[4] },
  group: {
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  line: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[3],
  },
  title: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary, flexShrink: 1 },
  meta: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  overdue: { color: theme.colors.danger },
  record: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    minHeight: 44,
    gap: theme.spacing[2],
  },
  recordText: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary, flexShrink: 1 },
  action: { marginTop: theme.spacing[2], alignSelf: 'flex-start' as const },
  bill: { flex: 1, minWidth: 0 },
});
