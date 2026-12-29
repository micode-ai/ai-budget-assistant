import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ServiceKind } from '@budget/shared-types';
import { api } from '@/services/api';
import { SERVICE_KINDS, serviceLabelKey } from '@/features/installments/servicePlan';
import { Button } from '@/components/shared/Button';
import { FormChip } from '@/components/shared/FormChip';
import { showAlert } from '@/utils/alert';
import { useStyles, type Theme } from '@/theme';

interface Props {
  expenseId: string;
  /** `ServiceKind` or `none`. */
  current: string;
  canEdit: boolean;
  onDone: () => void;
}

/** What one bill is for. The answer also holds for the supplier's other bills (the server remembers it). */
export function BillServicePicker({ expenseId, current, canEdit, onDone }: Props) {
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const [saving, setSaving] = useState(false);

  const choose = async (service: ServiceKind | 'none') => {
    if (service === current) return;
    setSaving(true);
    try {
      await api.setBillService(expenseId, service);
      onDone();
    } catch (e) {
      console.warn('[utilities] bill service failed', e);
      showAlert(t('common.error'), t('installments.errorGeneric'));
      setSaving(false);
    }
  };

  return (
    <View style={styles.box}>
      {canEdit && (
        <>
          <Text style={styles.hint}>{t('utilities.costs.pick')}</Text>
          <View style={styles.chips}>
            {SERVICE_KINDS.map((k) => (
              <FormChip key={k} role="radio" label={t(serviceLabelKey(k))} selected={current === k} disabled={saving} onPress={() => void choose(k)} />
            ))}
            <FormChip role="radio" label={t('utilities.costs.notBill')} selected={current === 'none'} disabled={saving} onPress={() => void choose('none')} />
          </View>
        </>
      )}
      <Button
        label={t('utilities.costs.openExpense')}
        variant="ghost"
        size="sm"
        onPress={() => router.push(`/expense/${expenseId}` as never)}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  box: { paddingLeft: theme.spacing[3], paddingBottom: theme.spacing[2], gap: theme.spacing[2], alignItems: 'flex-start' as const },
  hint: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  chips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
});
