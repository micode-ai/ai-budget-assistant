import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { ExpenseDocumentMeta, InsuranceClaim, PolicyRecord } from '@budget/shared-types';
import { useStyles, useTheme, type Theme } from '@/theme';
import { api } from '@/services/api';
import { getIntlLocale } from '@/i18n';
import { formatPlanDay } from '@/features/plan/planSummaries';
import { DocumentsCard } from '@/components/shared/DocumentsCard';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/shared/Skeleton';
import { ClaimForm } from '@/components/subscriptions/ClaimForm';
import { showAlert } from '@/utils/alert';
import type { InsuranceClaimInput } from '@/services/userSubscriptions.api';

const POLICY_DOCUMENTS_MAX = 5;

interface Props {
  subscriptionId: string;
  currencyCode: string;
  canEdit: boolean;
}

/** The policy's own file, its claims, and premiums paid against claims received. */
export function PolicyRecordSection({ subscriptionId, currencyCode, canEdit }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const [record, setRecord] = useState<PolicyRecord | null>(null);
  const [failed, setFailed] = useState(false);
  /** A claim id, 'new', or null when the form is closed. */
  const [editing, setEditing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setRecord(await api.getPolicyRecord(subscriptionId));
    } catch (e) {
      console.warn('[PolicyRecordSection] load failed', e);
      setFailed(true);
    }
  }, [subscriptionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const source = useMemo(
    () => ({
      add: (doc: { name: string; mimeType: string; dataBase64: string }) => api.addPolicyDocument(subscriptionId, doc),
      get: (docId: string) => api.getPolicyDocument(subscriptionId, docId),
      remove: (docId: string) => api.deletePolicyDocument(subscriptionId, docId),
    }),
    [subscriptionId],
  );

  const setDocs = (update: (docs: ExpenseDocumentMeta[]) => ExpenseDocumentMeta[]) =>
    setRecord((r) => r && { ...r, documents: update(r.documents) });

  if (!record) {
    return failed ? (
      <EmptyState
        icon="cloud-offline-outline"
        title={t('policyRecord.loadFailed')}
        action={{ label: t('common.retry'), onPress: load }}
      />
    ) : (
      <Skeleton height={120} />
    );
  }

  const { totals, claims, encrypted } = record;
  const money = (n: number, code: string = totals.currencyCode) => formatCurrency(n, code as any);

  const save = async (input: InsuranceClaimInput) => {
    if (editing === 'new') await api.addInsuranceClaim(subscriptionId, input);
    else if (editing) await api.updateInsuranceClaim(subscriptionId, editing, input);
    setEditing(null);
    // The totals are the server's: read them again.
    await load();
  };

  const remove = (claim: InsuranceClaim) => {
    showAlert(t('policyRecord.deleteClaimTitle'), t('policyRecord.deleteClaimConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteInsuranceClaim(subscriptionId, claim.id);
            setEditing(null);
            await load();
          } catch {
            showAlert(t('common.error'), t('policyRecord.errorSave'));
          }
        },
      },
    ]);
  };

  const form = (claim: InsuranceClaim | null) => (
    <ClaimForm
      key={claim?.id ?? 'new'}
      claim={claim}
      claims={claims}
      currencyCode={claim?.currencyCode ?? currencyCode}
      encrypted={encrypted}
      onSave={save}
      onCancel={() => setEditing(null)}
      onDelete={claim ? () => remove(claim) : undefined}
    />
  );

  return (
    <View style={styles.wrap}>
      {encrypted && canEdit && record.documents.length === 0 && (
        <Text style={styles.caption}>{t('policyRecord.docsEncrypted')}</Text>
      )}
      <DocumentsCard
        title={t('policyRecord.docsTitle')}
        docs={record.documents}
        onChange={setDocs}
        source={source}
        max={POLICY_DOCUMENTS_MAX}
        canEdit={canEdit}
        canAdd={!encrypted}
        limitMessage={t('policyRecord.docsLimit', { count: POLICY_DOCUMENTS_MAX })}
        encryptedMessage={t('policyRecord.docsEncrypted')}
        style={styles.noMargin}
      />

      <View style={styles.card}>
        <Text style={styles.title}>{t('policyRecord.claimsTitle')}</Text>

        <View style={styles.total}>
          <Text style={styles.caption}>{t('policyRecord.premiumsPaid')}</Text>
          <Text style={styles.value}>{totals.premiumsPaid === null ? '—' : money(totals.premiumsPaid)}</Text>
        </View>
        <View style={styles.total}>
          <Text style={styles.caption}>{t('policyRecord.claimsReceived')}</Text>
          <Text style={styles.value}>{money(totals.claimsReceived)}</Text>
        </View>
        {totals.claimsPending > 0 && (
          <View style={styles.total}>
            <Text style={styles.caption}>{t('policyRecord.claimsPending')}</Text>
            <Text style={styles.value}>{money(totals.claimsPending)}</Text>
          </View>
        )}
        <Text style={styles.caption}>
          {t(totals.premiumsPaid === null ? 'policyRecord.premiumsUnavailable' : 'policyRecord.premiumsNote')}
        </Text>
        {totals.fxApproximate && <Text style={styles.caption}>{t('policyRecord.fxNote')}</Text>}

        {/* A failed re-read leaves the figures above as they were before the last change. */}
        {failed && (
          <>
            <Text style={styles.caption}>{t('policyRecord.loadFailed')}</Text>
            <Button label={t('common.retry')} variant="secondary" size="sm" onPress={load} />
          </>
        )}
        {claims.length === 0 && editing !== 'new' && <Text style={styles.caption}>{t('policyRecord.claimsEmpty')}</Text>}
        {claims.map((c) =>
          editing === c.id ? (
            form(c)
          ) : (
            <TouchableOpacity
              key={c.id}
              style={styles.row}
              onPress={canEdit ? () => setEditing(c.id) : undefined}
              disabled={!canEdit}
              accessibilityRole={canEdit ? 'button' : undefined}
            >
              <View style={styles.rowText}>
                <Text style={styles.name}>
                  {formatPlanDay(c.date, locale)} · {t(`policyRecord.status.${c.status}`)}
                </Text>
                {!!c.note && <Text style={styles.caption}>{c.note}</Text>}
                {c.income && (
                  <Text style={styles.caption}>
                    {t('policyRecord.receivedFrom', {
                      amount: money(c.income.amount, c.income.currencyCode),
                      date: formatPlanDay(c.income.date, locale),
                    })}
                  </Text>
                )}
              </View>
              <Text style={styles.value}>{money(c.amount, c.currencyCode)}</Text>
              {canEdit && <Ionicons name="chevron-forward" size={16} color={theme.colors.textTertiary} />}
            </TouchableOpacity>
          ),
        )}

        {editing === 'new' && form(null)}
        {canEdit && editing === null && (
          <Button label={t('policyRecord.addClaim')} icon="add" variant="secondary" onPress={() => setEditing('new')} />
        )}
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  wrap: { gap: theme.spacing[4] },
  noMargin: { marginBottom: 0 },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    gap: theme.spacing[2],
    ...theme.shadows.md,
  },
  title: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  total: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, gap: theme.spacing[3] },
  caption: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  value: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  rowText: { flex: 1 },
  name: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
});
