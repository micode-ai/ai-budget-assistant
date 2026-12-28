import { useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ConvertToTransferPreview } from '@budget/shared-types';
import { formatCurrency, generateUUID } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { showAlert } from '@/utils/alert';
import { parseAmount } from '@/utils/amount';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import {
  convertTargets,
  convertToTransfer,
  type ConvertibleRow,
} from '@/features/convertTransfer/convertToTransfer';

interface Props {
  target: ConvertibleRow;
  onClose: () => void;
  /** The entry is gone: the caller leaves its detail view. */
  onConverted: () => void;
}

/**
 * "This was a transfer": pick the other account, optionally merge the matching opposite entry,
 * confirm. One dialog for the phone screens and the desktop dialog.
 */
export function ConvertToTransferDialog({ target, onClose, onConverted }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const accounts = useAccountStore((s) => s.accounts);
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const targets = convertTargets(accounts, currentAccountId);

  const [otherId, setOtherId] = useState<string | null>(null);
  const [preview, setPreview] = useState<ConvertToTransferPreview | null>(null);
  const [failed, setFailed] = useState(false);
  const [mergeId, setMergeId] = useState<string | null>(null);
  const [received, setReceived] = useState('');
  const [busy, setBusy] = useState(false);
  // The other side defaults to the other account's currency; it may also hold this one.
  const [sameCurrency, setSameCurrency] = useState(false);
  const attempt = useRef({ choice: '', localId: '' });
  // Only the latest account's answer may land.
  const latest = useRef<string | null>(null);

  const other = accounts.find((a) => a.id === otherId);
  const current = accounts.find((a) => a.id === currentAccountId);
  // Unpushed local edits would be lost: the server builds the transfer from its own copy.
  const unsynced = target.row.syncStatus !== 'synced';

  const pick = async (id: string) => {
    latest.current = id;
    setOtherId(id);
    setPreview(null);
    setFailed(false);
    setMergeId(null);
    setReceived('');
    setSameCurrency(false);
    try {
      const next = await api.getConvertPreview(target.kind, target.row.id, id);
      if (latest.current !== id) return;
      setPreview(next);
      // Preselected only on the same day; a looser match is for the user to tick.
      setMergeId(next.candidates.find((c) => c.date === next.date)?.id ?? null);
      const otherCurrency = accounts.find((a) => a.id === id)?.currencyCode;
      if (otherCurrency && otherCurrency !== next.currencyCode) {
        const rates = await api.getExchangeRates(next.currencyCode).catch(() => null);
        const rate = rates?.rates[otherCurrency];
        if (rate && latest.current === id) setReceived((v) => v || (next.amount * rate).toFixed(2));
      }
    } catch {
      if (latest.current === id) setFailed(true);
    }
  };

  const canChooseCurrency = !!preview && !mergeId && !!other && other.currencyCode !== preview.currencyCode;
  const needsAmount = canChooseCurrency && !sameCurrency;
  const otherAmount = needsAmount ? parseAmount(received) : undefined;
  const ready = !!preview && !preview.blocker && (!needsAmount || (otherAmount ?? 0) > 0);

  const confirm = async () => {
    if (!ready || !otherId || !other || busy) return;
    setBusy(true);
    try {
      const choice = {
        otherAccountId: otherId,
        counterpartId: mergeId ?? undefined,
        otherCurrency: needsAmount ? other.currencyCode : undefined,
        otherAmount,
      };
      const key = JSON.stringify(choice);
      if (attempt.current.choice !== key) attempt.current = { choice: key, localId: generateUUID() };
      const undo = await convertToTransfer(target, { ...choice, localId: attempt.current.localId });
      onConverted();
      showAlert(t('convertTransfer.doneTitle'), t('convertTransfer.doneMessage', { account: other.name }), [
        {
          text: t('convertTransfer.undo'),
          onPress: () => {
            void undo().catch(() => showAlert(t('common.error'), t('convertTransfer.undoError')));
          },
        },
        { text: t('common.ok') },
      ]);
    } catch (e) {
      setBusy(false);
      // 404: the server does not have this entry yet.
      const status = (e as { status?: number } | null)?.status;
      showAlert(t('common.error'), t(status === 404 ? 'convertTransfer.notSynced' : 'convertTransfer.error'));
    }
  };

  // What both hidden entries carry.
  const merged = preview?.candidates.find((c) => c.id === mergeId);
  const losses = [...new Set([...(preview?.losses ?? []), ...(merged?.losses ?? [])])];
  const out = target.kind === 'expense';
  const fromName = (out ? current : other)?.name;
  const toName = (out ? other : current)?.name;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={busy ? undefined : onClose}>
      <Pressable style={styles.overlay} onPress={busy ? undefined : onClose}>
        <Pressable style={[styles.panel, { paddingBottom: theme.spacing[5] + insets.bottom }]}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('convertTransfer.title')}</Text>
            <Pressable onPress={onClose} disabled={busy} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            {unsynced ? (
              <Text style={styles.warning}>{t('convertTransfer.notSynced')}</Text>
            ) : targets.length === 0 ? (
              <Text style={styles.body}>{t('convertTransfer.noAccounts')}</Text>
            ) : (
              <>
                <Text style={styles.body}>
                  {t(out ? 'convertTransfer.pickTo' : 'convertTransfer.pickFrom')}
                </Text>
                <View style={styles.chips}>
                  {targets.map((a) => (
                    <Pressable
                      key={a.id}
                      style={[styles.chip, a.id === otherId && styles.chipActive]}
                      onPress={() => void pick(a.id)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityState={{ selected: a.id === otherId }}
                    >
                      <Text style={styles.chipText}>{a.name}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            {otherId && !preview && !failed && <ActivityIndicator color={theme.colors.primary} />}
            {failed && <Text style={styles.warning}>{t('convertTransfer.loadError')}</Text>}
            {preview?.blocker && (
              <Text style={styles.warning}>{t(`convertTransfer.blocked.${preview.blocker}`)}</Text>
            )}

            {preview && !preview.blocker && (
              <>
                <Text style={styles.summary}>
                  {fromName} → {toName}
                </Text>
                <Text style={styles.body}>
                  {formatCurrency(preview.amount, preview.currencyCode)} · {preview.date}
                </Text>

                {preview.candidates.length > 0 && (
                  <View style={styles.section}>
                    <Text style={styles.body}>{t('convertTransfer.matchTitle', { account: other?.name })}</Text>
                    {preview.candidates.map((c) => (
                      <Pressable
                        key={c.id}
                        style={styles.option}
                        onPress={() => setMergeId(mergeId === c.id ? null : c.id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: mergeId === c.id }}
                      >
                        <Ionicons
                          name={mergeId === c.id ? 'checkbox' : 'square-outline'}
                          size={22}
                          color={theme.colors.primary}
                        />
                        <Text style={styles.optionText}>
                          {c.date} · {formatCurrency(c.amount, c.currencyCode)}
                          {c.description ? ` · ${c.description}` : ''}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}

                {canChooseCurrency && (
                  <View style={[styles.chips, styles.section]}>
                    {[other.currencyCode, preview.currencyCode].map((code, index) => (
                      <Pressable
                        key={code}
                        style={[styles.chip, sameCurrency === (index === 1) && styles.chipActive]}
                        onPress={() => setSameCurrency(index === 1)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: sameCurrency === (index === 1) }}
                      >
                        <Text style={styles.chipText}>{code}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                {needsAmount && (
                  <View style={styles.section}>
                    <Text style={styles.body}>
                      {t(out ? 'convertTransfer.receivedAmount' : 'convertTransfer.sentAmount', {
                        currency: other?.currencyCode,
                      })}
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={received}
                      onChangeText={setReceived}
                      keyboardType="decimal-pad"
                      accessibilityLabel={t(out ? 'convertTransfer.receivedAmount' : 'convertTransfer.sentAmount', {
                        currency: other?.currencyCode,
                      })}
                    />
                  </View>
                )}

                {losses.length > 0 && (
                  <Text style={styles.warning}>
                    {t('convertTransfer.losses', {
                      items: losses.map((l) => t(`convertTransfer.loss.${l}`)).join(', '),
                    })}
                  </Text>
                )}
              </>
            )}
          </ScrollView>
          <Button
            label={t('convertTransfer.confirm')}
            onPress={() => void confirm()}
            disabled={!ready || unsynced}
            loading={busy}
            style={styles.confirm}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  overlay: {
    flex: 1,
    backgroundColor: theme.colors.overlay,
    justifyContent: 'flex-end' as const,
    alignItems: 'center' as const,
  },
  panel: {
    width: '100%' as const,
    maxWidth: 480,
    maxHeight: '85%' as const,
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
  },
  header: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: theme.spacing[3],
  },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary, flex: 1 },
  body: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, marginBottom: theme.spacing[2] },
  warning: { ...theme.textStyles.bodySm, color: theme.colors.warning, marginVertical: theme.spacing[2] },
  summary: { ...theme.textStyles.bodyLargeMedium, color: theme.colors.textPrimary, marginTop: theme.spacing[2] },
  chips: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[3],
  },
  chip: {
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.full,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  chipActive: { borderColor: theme.colors.primary },
  chipText: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary },
  section: { marginTop: theme.spacing[3] },
  option: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[2],
  },
  optionText: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary, flex: 1 },
  input: {
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
  },
  confirm: { marginTop: theme.spacing[3] },
});
