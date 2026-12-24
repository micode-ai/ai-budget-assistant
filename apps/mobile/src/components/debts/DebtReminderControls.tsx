import { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { DebtSummary, UpdateDebtFollowUpDto } from '@budget/shared-types';
import { useStyles, type Theme } from '@/theme';
import { useDebtStore } from '@/stores/debtStore';
import { useAccountStore } from '@/stores/accountStore';
import { formatDueDate } from '@/features/debts/debtDisplay';
import { activeSnooze, snoozeDate, SNOOZE_PRESETS } from '@/features/debts/debtReminders';
import { fromDateInputValue } from '@/utils/dateInput';

/** Snooze and mute for one open debt's reminders. Hidden until the settings are loaded. */
export function DebtReminderControls({ item }: { item: DebtSummary }) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const followUps = useDebtStore((s) => s.followUps);
  const setFollowUp = useDebtStore((s) => s.setFollowUp);
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  // No due date means no reminders, so there is nothing to snooze or mute.
  if (!canEdit || !followUps || !item.dueDate || item.status === 'paid') return null;

  const followUp = followUps[item.id];
  const muted = followUp?.muted ?? false;
  const snoozedUntil = activeSnooze(followUp?.snoozedUntil);
  const snoozedDate = snoozedUntil ? fromDateInputValue(snoozedUntil, new Date()) : null;

  const save = async (dto: UpdateDebtFollowUpDto) => {
    setSaving(true);
    setFailed(false);
    try {
      await setFollowUp(item.id, dto);
      setChoosing(false);
    } catch (error) {
      console.warn('[DebtReminderControls] save failed', error);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const action = (label: string, onPress: () => void) => (
    <TouchableOpacity
      key={label}
      style={styles.action}
      onPress={onPress}
      disabled={saving}
      accessibilityRole="button"
    >
      <Text style={styles.actionText}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {muted ? <Text style={styles.status}>{t('debt.remindersOff')}</Text> : null}
      {!muted && snoozedDate ? (
        <Text style={styles.status}>
          {t('debt.snoozedUntil', { date: formatDueDate(snoozedDate) })}
        </Text>
      ) : null}
      <View style={styles.actions}>
        {muted ? (
          action(t('debt.unmuteReminders'), () => save({ muted: false }))
        ) : choosing ? (
          SNOOZE_PRESETS.map((preset) =>
            action(t(preset.labelKey), () => save({ snoozedUntil: snoozeDate(preset.days) })),
          )
        ) : (
          <>
            {snoozedUntil
              ? action(t('debt.cancelSnooze'), () => save({ snoozedUntil: null }))
              : item.status === 'overdue'
                ? action(t('debt.remindLater'), () => setChoosing(true))
                : null}
            {action(t('debt.muteReminders'), () => save({ muted: true }))}
          </>
        )}
      </View>
      {failed ? <Text style={styles.error}>{t('debt.reminderSaveFailed')}</Text> : null}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    marginTop: theme.spacing[3],
    gap: theme.spacing[2],
  },
  status: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  actions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  action: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surfaceSecondary,
  },
  actionText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  error: {
    ...theme.textStyles.bodySm,
    color: theme.colors.danger,
  },
});
