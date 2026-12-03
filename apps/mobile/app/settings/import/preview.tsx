import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, FlatList, ActivityIndicator, Modal } from 'react-native';
import { showAlert } from '@/utils/alert';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ImportRow } from '@budget/shared-types';
import { formatCurrency, formatDate, SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { api } from '@/services/api';
import { useImportStore } from '@/stores/importStore';
import { useExpenseStore } from '@/stores/expenseStore';
import { useIncomeStore } from '@/stores/incomeStore';
import { getIntlLocale } from '@/i18n';
import AiMappingChips from '@/components/import/AiMappingChips';
import ImportNoticeBanner from '@/components/import/ImportNoticeBanner';
import { buildPreviewNotices } from '@/features/import/previewNotices';
import { applyCurrencyOverride } from '@/features/import/applyCurrencyOverride';
import { buildCommitMappingContext } from '@/features/import/buildCommitMappingContext';
import { isTierRequiredError } from '@/services/importErrors';
import { useUpgradeStore } from '@/stores/upgradeStore';
import { trackAction } from '@/services/telemetry';
import { MIN_REPORT_EXPENSES } from '@/features/import/importReport';
import { exitImportFlow } from '@/features/import/importExit';
import { fontFamilies } from '@/theme/typography';
import { useWalletStore } from '@/stores/walletStore';
import { TransferSuggestionsSection } from '@/components/import/TransferSuggestionsSection';
import {
  buildTransferPairs,
  effectiveAcceptedRowIdxs,
  seedAcceptedTransfers,
  setTransferAccepted,
  summarizeImportSelection,
} from '@/features/import/transferPairs';

/** Every non-`alreadyImported` row checked — the initial/re-seeded default. */
function seedSelected(rowsForSeed: ImportRow[]): Set<number> {
  return new Set(rowsForSeed.filter((r) => !r.alreadyImported).map((r) => r.idx));
}

export default function ImportPreviewScreen() {
  useEffect(() => {
    trackAction('import_bank', 'started');
  }, []);

  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const preview = useImportStore((s) => s.previewData);
  const file = useImportStore((s) => s.fileAsset);
  const setPreview = useImportStore((s) => s.setPreview);
  const setBankId = useImportStore((s) => s.setPickedBankId);
  const [committing, setCommitting] = useState(false);

  // Currency correction for an AI-assumed currency (see buildPreviewNotices).
  // These hooks — and `rows`/`effectiveRows` below — are declared
  // unconditionally, ABOVE every early return in this component: `preview`
  // (and therefore which branch renders) can change on a re-render of this
  // same mounted screen (e.g. the needs_picker branch below calls
  // `setPreview` without navigating away), so a hook declared after one of
  // the early returns would be called on some renders and not others —
  // a Rules-of-Hooks violation, not just a style nit.
  const [currencyOverride, setCurrencyOverride] = useState<string | null>(null);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);

  const locale = getIntlLocale();

  const rows = useMemo<ImportRow[]>(
    () => (preview?.status === 'parsed' ? (preview.rows ?? []) : []),
    [preview],
  );

  const [selected, setSelected] = useState<Set<number>>(() => seedSelected(rows));

  // Re-seed `selected` whenever a NEW preview's rows arrive — including the
  // in-place needs_picker -> parsed transition, where the bank-picker retry
  // below calls setPreview() on this SAME mounted screen without navigating.
  // The useState initializer above only runs once, at mount, against
  // whatever `preview` was at that instant — for that transition it was
  // still needs_picker (no rows), so without this effect the freshly-parsed
  // rows would render with nothing checked and Import permanently disabled.
  //
  // `rows` is a `useMemo` keyed only on `preview`, so its identity is stable
  // across every OTHER re-render this screen goes through — toggling a
  // checkbox, opening the currency picker, applying a currency override —
  // none of those touch `preview`, so none of them change `rows`'s identity,
  // so this effect cannot fire on them and cannot clobber a user's manual
  // selection. It fires exactly when a genuinely new preview (and therefore
  // a new row set) arrives, which is also when re-seeding is correct: a new
  // file or a new parse is a fresh list, not a continuation of the old one.
  useEffect(() => {
    setSelected(seedSelected(rows));
  }, [rows]);

  // Own-account transfer suggestions (ABA-902). Seeded with every high-confidence
  // pair accepted; re-seeded only when a new preview arrives, like `selected`.
  const suggestions = useMemo(
    () => (preview?.status === 'parsed' ? (preview.transferSuggestions ?? []) : []),
    [preview],
  );
  const [acceptedTransfers, setAcceptedTransfers] = useState<Set<number>>(() =>
    seedAcceptedTransfers(suggestions, rows),
  );
  useEffect(() => {
    setAcceptedTransfers(seedAcceptedTransfers(suggestions, rows));
  }, [suggestions, rows]);
  const rowsByIdx = useMemo(() => new Map(rows.map((r) => [r.idx, r])), [rows]);
  const transferRowIdxs = useMemo(
    () => effectiveAcceptedRowIdxs(suggestions, acceptedTransfers, selected),
    [suggestions, acceptedTransfers, selected],
  );
  const selectionSummary = useMemo(
    () => summarizeImportSelection(rows, selected, transferRowIdxs),
    [rows, selected, transferRowIdxs],
  );

  // The commit payload IS `rows` (each carrying its own currencyCode) — so a
  // user's currency correction is applied here, before anything downstream
  // (list rendering, selection, commit) ever reads `rows` again.
  const effectiveRows = useMemo(
    () => applyCurrencyOverride(rows, currencyOverride),
    [rows, currencyOverride],
  );

  if (!preview) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.centered}>
          <Text style={styles.rowLabel}>—</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (preview.status === 'needs_picker') {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <Text style={styles.pickerTitle}>{t('bankImport.pickBankTitle')}</Text>
        <Text style={styles.pickerSubtitle}>{t('bankImport.pickBankSubtitle')}</Text>
        {preview.supportedBanks?.map((b) => (
          <TouchableOpacity
            key={b.id}
            style={styles.pickerRow}
            activeOpacity={0.7}
            onPress={async () => {
              if (!file) return;
              setBankId(b.id);
              if (b.id === 'universal') {
                router.replace('/settings/import/mapper');
                return;
              }
              try {
                const res = await api.importBankPreview(file, { bankId: b.id });
                setPreview(res);
              } catch (err) {
                if (isTierRequiredError(err)) {
                  useUpgradeStore.getState().show(t('bankImport.aiPdfPaywall'), err.requiredTier ?? 'pro');
                  return;
                }
                showAlert(
                  t('bankImport.error.parseFailed'),
                  err instanceof Error ? err.message : String(err),
                );
              }
            }}
          >
            <Ionicons name="business-outline" size={20} color={theme.colors.primary} />
            <Text style={styles.rowLabel}>{b.displayName}</Text>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
          </TouchableOpacity>
        ))}
      </SafeAreaView>
    );
  }

  if (preview.status === 'needs_ai_consent') {
    router.replace('/settings/import/ai-consent');
    return null;
  }

  if (preview.status === 'needs_mapping') {
    router.replace('/settings/import/mapper');
    return null;
  }

  // status === 'parsed' (rows / effectiveRows are computed above, unconditionally)

  const toggle = (idx: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });

  const handleSetTransferAccepted = (rowIdx: number, on: boolean) => {
    setAcceptedTransfers((prev) => setTransferAccepted(prev, rowIdx, on));
    // Accepting a pair on a row the user had unticked brings the row back:
    // the server only pairs a row that is in the commit payload.
    if (on) setSelected((prev) => (prev.has(rowIdx) ? prev : new Set(prev).add(rowIdx)));
  };

  const handleImport = async () => {
    setCommitting(true);
    try {
      const rowsToCommit = effectiveRows.filter((r) => selected.has(r.idx) && !r.alreadyImported);
      const state = useImportStore.getState();
      const pending = state.pendingMapping;
      const bankId = state.pickedBankId;
      const transferPairs = buildTransferPairs(suggestions, acceptedTransfers, selected);

      const result = await api.importBankCommit({
        rows: rowsToCommit,
        ...(transferPairs ? { transferPairs } : {}),
        // The parser that actually read the file, so the batch is labelled with
        // it in "Past imports" rather than as "universal". Not the picked id:
        // the server may have fallen back to another parser or to AI mapping.
        // A mapper trip below overrides it with its own bankId.
        ...(preview.detectedBankId ? { bankId: preview.detectedBankId } : {}),
        ...buildCommitMappingContext(preview, pending, bankId),
      });

      trackAction('import_bank', 'completed');

      await useExpenseStore.getState().loadExpenses({ force: true });
      await useIncomeStore.getState().loadIncomes({ force: true });
      if ((result.createdTransfers ?? 0) > 0) {
        // The transfers and the other account's superseded row live in the wallet data.
        const wallet = useWalletStore.getState();
        void wallet.loadWallet();
        void wallet.loadAccountSummaries();
      }

      // A real statement gets the instant report (ABA-643); a handful of rows keeps the plain alert.
      if (result.batchId && result.createdExpenses >= MIN_REPORT_EXPENSES) {
        router.replace({ pathname: '/settings/import/report', params: { batchId: result.batchId } });
        return;
      }

      const summaryLines = [
        t('bankImport.summary', {
          expenses: result.createdExpenses,
          incomes: result.createdIncomes,
          exchanges: result.createdExchanges,
        }),
      ];
      if ((result.createdTransfers ?? 0) > 0) {
        summaryLines.push(t('bankImport.transfers.created', { count: result.createdTransfers }));
      }
      if ((result.skippedTransferPairs ?? 0) > 0) {
        summaryLines.push(t('bankImport.transfers.skipped', { count: result.skippedTransferPairs }));
      }
      showAlert(
        t('common.done'),
        summaryLines.join('\n'),
        [{ text: t('common.ok'), onPress: exitImportFlow }],
      );
    } catch (err) {
      trackAction('import_bank', 'failed');
      showAlert(
        t('bankImport.error.parseFailed'),
        err instanceof Error ? err.message : String(err),
      );
    } finally {
      setCommitting(false);
    }
  };

  const renderRow = ({ item }: { item: ImportRow }) => {
    const checked = selected.has(item.idx);
    const isDisabled = item.alreadyImported;
    // A possibleMerge row has at least one candidate in a different currency.
    // Default action = import as new (row stays selected). The user can open the
    // merge screen to merge with an existing record instead.
    const isTransfer = !isDisabled && checked && transferRowIdxs.has(item.idx);
    const hasPossibleMerge = !isDisabled && item.kind === 'expense' && (item as any).possibleMerge === true;

    let kindIcon: React.ComponentProps<typeof Ionicons>['name'];
    let kindColor: string;
    if (item.kind === 'expense') {
      kindIcon = 'arrow-down-circle-outline';
      kindColor = theme.colors.danger;
    } else if (item.kind === 'income') {
      kindIcon = 'trending-up-outline';
      kindColor = theme.colors.success;
    } else {
      kindIcon = 'swap-horizontal-outline';
      kindColor = theme.colors.info;
    }

    return (
      <TouchableOpacity
        style={[styles.row, isDisabled && styles.rowDisabled]}
        onPress={() => !isDisabled && toggle(item.idx)}
        activeOpacity={isDisabled ? 1 : 0.7}
      >
        <Ionicons
          name={checked ? 'checkbox-outline' : 'square-outline'}
          size={22}
          color={isDisabled ? theme.colors.textDisabled : theme.colors.primary}
          style={styles.checkbox}
        />

        <View style={[styles.kindIconContainer, { backgroundColor: kindColor + '18' }]}>
          <Ionicons name={kindIcon} size={18} color={kindColor} />
        </View>

        <View style={styles.rowBody}>
          <View style={styles.rowTopLine}>
            <Text style={[styles.rowDescription, isDisabled && styles.rowTextDim]} numberOfLines={1}>
              {item.merchant || item.description}
            </Text>
            <Text
              style={[
                styles.rowAmount,
                item.kind === 'expense'
                  ? styles.amountExpense
                  : item.kind === 'income'
                    ? styles.amountIncome
                    : styles.amountFx,
                isDisabled && styles.rowTextDim,
              ]}
            >
              {item.kind === 'expense' ? '-' : item.kind === 'income' ? '+' : ''}
              {formatCurrency(Math.abs(item.amount), item.currencyCode)}
            </Text>
          </View>

          <View style={styles.rowBottomLine}>
            <Text style={[styles.rowDate, isDisabled && styles.rowTextDim]}>
              {formatDate(item.date, undefined, locale)}
            </Text>

            {item.suggestedCategoryName && !isDisabled && !isTransfer && (
              <View style={styles.categoryChip}>
                <Text style={styles.categoryChipText} numberOfLines={1}>
                  {item.suggestedCategoryName}
                </Text>
              </View>
            )}

            {isDisabled && (
              <View style={styles.alreadyImportedPill}>
                <Text style={styles.alreadyImportedText}>
                  {t('wiseImport.preview.alreadyImported')}
                </Text>
              </View>
            )}

            {isTransfer && (
              <View style={styles.transferPill}>
                <Ionicons name="swap-horizontal-outline" size={12} color={theme.colors.primary} />
                <Text style={styles.transferPillText}>{t('bankImport.transfers.willBeTransfer')}</Text>
              </View>
            )}

            {hasPossibleMerge && (
              <View style={styles.possibleMergePill}>
                <Text style={styles.possibleMergeText}>
                  {t('bankImport.possibleMerge')}
                </Text>
              </View>
            )}
          </View>

          {/* Possible-merge action row: offered only when a cross-currency match exists. */}
          {hasPossibleMerge && (
            <View style={styles.mergeActionRow}>
              <TouchableOpacity
                style={styles.mergeActionBtn}
                activeOpacity={0.7}
                onPress={() => {
                  const candidateIds: string[] = (item as any).mergeCandidateIds ?? [];
                  if (candidateIds.length === 0) return;
                  // Navigate to the merge screen with the first candidate.
                  // The import row doesn't yet have a local id, so we exclude it
                  // from commit by de-selecting it first.
                  setSelected((prev) => {
                    const next = new Set(prev);
                    next.delete(item.idx);
                    return next;
                  });
                  router.push({
                    pathname: '/expense/merge' as any,
                    params: {
                      // bId = the existing server-side candidate; aId left blank (row not yet created)
                      bId: candidateIds[0],
                      aId: '',
                    },
                  });
                }}
              >
                <Ionicons name="git-merge-outline" size={14} color={theme.colors.primary} />
                <Text style={styles.mergeActionText}>{t('bankImport.mergeWithExisting')}</Text>
              </TouchableOpacity>
              <Text style={styles.mergeOrText}>{t('common.or', 'or')}</Text>
              <Text style={styles.importAsNewText}>{t('bankImport.importAsNew')}</Text>
            </View>
          )}

        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Parse errors warning banner */}
      {(preview.parseErrors ?? 0) > 0 && (
        <View style={styles.warningBanner}>
          <Ionicons name="warning-outline" size={18} color={theme.colors.warning} />
          <Text style={styles.warningText}>
            {t('bankImport.parseErrorsBanner', { count: preview.parseErrors })}
          </Text>
        </View>
      )}

      {buildPreviewNotices({ ...preview, currencyAssumed: currencyOverride ?? preview.currencyAssumed })
        .map((n) =>
          n.key === 'bankImport.aiCurrencyAssumed' ? (
            <ImportNoticeBanner
              key={n.key}
              notice={n}
              actionLabel={t('bankImport.aiCurrencyFix')}
              onAction={() => setShowCurrencyPicker(true)}
            />
          ) : (
            <ImportNoticeBanner key={n.key} notice={n} />
          ),
        )}

      {preview.aiInferred && preview.aiMapping ? (
        <AiMappingChips
          mapping={preview.aiMapping}
          bankLabel={preview.aiBankLabel}
          onEdit={() => router.push('/settings/import/mapper')}
        />
      ) : null}

      {/* Preview header with selection count */}
      <View style={styles.previewHeader}>
        <Text style={styles.previewHeaderText}>
          {t('wiseImport.preview.selected', { count: selected.size })}
        </Text>
        {(preview.skipped ?? 0) > 0 && (
          <Text style={styles.previewHeaderSkipped}>
            {t('wiseImport.preview.skipped', { count: preview.skipped })}
          </Text>
        )}
      </View>

      {suggestions.length > 0 && (
        <Text style={styles.selectionSummary} testID="import-selection-summary">
          {t('bankImport.transfers.previewSummary', { ...selectionSummary })}
        </Text>
      )}

      <FlatList
        data={effectiveRows}
        keyExtractor={(r) => String(r.idx)}
        renderItem={renderRow}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          suggestions.length > 0 ? (
            <TransferSuggestionsSection
              suggestions={suggestions}
              rowsByIdx={rowsByIdx}
              acceptedRowIdxs={transferRowIdxs}
              onSetAccepted={handleSetTransferAccepted}
              locale={locale}
            />
          ) : null
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      <View style={styles.previewFooter}>
        <TouchableOpacity
          style={[styles.primaryButton, (selected.size === 0 || committing) && styles.primaryButtonDisabled]}
          onPress={handleImport}
          disabled={selected.size === 0 || committing}
          activeOpacity={0.8}
        >
          {committing ? (
            <ActivityIndicator color={theme.colors.textInverse} />
          ) : (
            <Text style={styles.primaryButtonText}>
              {t('common.import')} ({selected.size})
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <Modal
        visible={showCurrencyPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCurrencyPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity
            style={styles.backdrop}
            activeOpacity={1}
            onPress={() => setShowCurrencyPicker(false)}
          />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>{t('bankImport.aiCurrencyFix')}</Text>
            <FlatList
              data={SUPPORTED_CURRENCIES}
              keyExtractor={(c) => c.code}
              style={styles.currencyList}
              renderItem={({ item: currency }) => {
                const isSelected = (currencyOverride ?? preview.currencyAssumed) === currency.code;
                return (
                  <TouchableOpacity
                    style={[styles.currencyItem, isSelected && styles.currencyItemSelected]}
                    onPress={() => {
                      setCurrencyOverride(currency.code);
                      setShowCurrencyPicker(false);
                    }}
                  >
                    <Text style={styles.currencySymbol}>{currency.symbol}</Text>
                    <Text style={styles.currencyLabel}>{currency.name}</Text>
                    {isSelected && <Ionicons name="checkmark" size={20} color={theme.colors.primary} />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },

  // needs_picker branch
  pickerTitle: {
    ...theme.textStyles.h2,
    color: theme.colors.textPrimary,
    padding: theme.spacing[4],
  },
  pickerSubtitle: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    paddingHorizontal: theme.spacing[4],
    paddingBottom: theme.spacing[4],
  },
  pickerRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
    gap: theme.spacing[3],
  },

  // Warning banner
  warningBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: theme.colors.warningLight,
    padding: theme.spacing[3],
    gap: theme.spacing[2],
  },
  warningText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.warning,
    flex: 1,
  },

  // Preview header
  previewHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  previewHeaderText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  previewHeaderSkipped: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },

  // Row list
  listContent: {
    paddingVertical: theme.spacing[2],
  },
  separator: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginLeft: theme.spacing[4],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    backgroundColor: theme.colors.background,
  },
  rowDisabled: {
    opacity: 0.5,
  },
  checkbox: {
    marginRight: theme.spacing[2],
    marginTop: 2,
    flexShrink: 0,
  },
  kindIconContainer: {
    width: 32,
    height: 32,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginRight: theme.spacing[3],
    flexShrink: 0,
  },
  rowBody: {
    flex: 1,
    minWidth: 0,
  },
  rowTopLine: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
  },
  rowDescription: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    flex: 1,
    marginRight: theme.spacing[2],
  },
  rowTextDim: {
    color: theme.colors.textDisabled,
  },
  rowAmount: {
    ...theme.textStyles.bodyMedium,
    flexShrink: 0,
  },
  amountExpense: {
    color: theme.colors.danger,
  },
  amountIncome: {
    color: theme.colors.success,
  },
  amountFx: {
    color: theme.colors.info,
  },
  rowBottomLine: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginTop: theme.spacing[1],
    gap: theme.spacing[2],
    flexWrap: 'wrap' as const,
  },
  rowDate: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  categoryChip: {
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
  },
  categoryChipText: {
    ...theme.textStyles.caption,
    color: theme.colors.primary,
  },
  alreadyImportedPill: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
  },
  alreadyImportedText: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  transferPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
  },
  transferPillText: {
    ...theme.textStyles.caption,
    color: theme.colors.primary,
  },
  selectionSummary: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[4],
    paddingBottom: theme.spacing[2],
  },
  possibleMergePill: {
    backgroundColor: theme.colors.warningLight,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 2,
  },
  possibleMergeText: {
    ...theme.textStyles.caption,
    color: theme.colors.warning,
  },
  mergeActionRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginTop: theme.spacing[2],
    gap: theme.spacing[2],
    flexWrap: 'wrap' as const,
  },
  mergeActionBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    backgroundColor: theme.colors.primaryLight,
    borderRadius: theme.borderRadius.sm,
    paddingHorizontal: theme.spacing[2],
    paddingVertical: 4,
  },
  mergeActionText: {
    ...theme.textStyles.caption,
    color: theme.colors.primary,
    fontFamily: theme.fonts.medium,
  },
  mergeOrText: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  importAsNewText: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },

  // Footer / commit button
  previewFooter: {
    padding: theme.spacing[4],
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  primaryButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
    alignSelf: 'stretch' as const,
  },
  primaryButtonDisabled: {
    opacity: 0.4,
  },
  primaryButtonText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textInverse,
  },
  rowLabel: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    flex: 1,
  },

  // Currency-correction bottom sheet
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end' as const,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius['2xl'],
    borderTopRightRadius: theme.borderRadius['2xl'],
    padding: theme.spacing[6],
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.border,
    alignSelf: 'center' as const,
    marginBottom: theme.spacing[4],
  },
  modalTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  currencyList: {
    maxHeight: 360,
  },
  currencyItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: theme.spacing[2],
  },
  currencyItemSelected: {
    backgroundColor: theme.colors.primaryLight,
  },
  currencySymbol: {
    fontSize: 18,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
    width: 30,
  },
  currencyLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
    flex: 1,
  },
});
