import React, { useState } from 'react';
import { View, Text, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ImportRow } from '@budget/shared-types';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { useImportPreview } from '@/hooks/useImportPreview';
import { buildPreviewNotices } from '@/features/import/previewNotices';
import AiMappingChips from '@/components/import/AiMappingChips';
import ImportNoticeBanner from '@/components/import/ImportNoticeBanner';
import ImportBankPicker from '@/components/import/ImportBankPicker';
import ImportPreviewRow from '@/components/import/ImportPreviewRow';
import ImportPreviewFooter from '@/components/import/ImportPreviewFooter';
import ImportCheckedCard from '@/components/import/ImportCheckedCard';
import ImportCurrencyPickerModal from '@/components/import/ImportCurrencyPickerModal';
import ImportAccountsCard from '@/components/import/ImportAccountsCard';
import ImportRowTargetSheet from '@/components/import/ImportRowTargetSheet';
import { displayCategoryName } from '@/utils/categoryDisplayName';
import { TransferSuggestionsSection } from '@/components/import/TransferSuggestionsSection';

export default function ImportPreviewView() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const locale = getIntlLocale();
  const p = useImportPreview();
  const { preview, accounts, targets } = p;
  const [editing, setEditing] = useState<ImportRow | null>(null);
  const editingTarget = editing ? targets.get(editing.idx) : undefined;

  /** "House · Repairs": the account only when there is a choice, then its category. */
  const targetLabel = (row: ImportRow) => {
    const target = targets.get(row.idx);
    const account = accounts.find((a) => a.id === target?.accountId);
    if (!target || !account) return undefined;
    const category = account.categories.find((c) => c.id === target.categoryId);
    const label = category
      ? displayCategoryName(category)
      : row.suggestedCategoryName ?? t('bankImport.accounts.chooseCategory');
    return accounts.length > 1 ? `${account.name} · ${label}` : label;
  };
  /** The other account that already holds the line; undefined when it is the current one. */
  const recordedIn = (row: ImportRow) => {
    const id = targets.get(row.idx)?.accountId;
    return row.alreadyImported || id === accounts[0]?.id ? undefined : accounts.find((a) => a.id === id)?.name;
  };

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
    return <ImportBankPicker banks={preview.supportedBanks ?? []} onPick={p.pickBank} />;
  }

  if (preview.status === 'needs_ai_consent') {
    router.replace('/settings/import/ai-consent');
    return null;
  }

  if (preview.status === 'needs_mapping') {
    router.replace('/settings/import/mapper');
    return null;
  }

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

      {buildPreviewNotices({ ...preview, currencyAssumed: p.currencyOverride ?? preview.currencyAssumed }).map((n) =>
        n.key === 'bankImport.aiCurrencyAssumed' ? (
          <ImportNoticeBanner
            key={n.key}
            notice={n}
            actionLabel={t('bankImport.aiCurrencyFix')}
            onAction={() => p.setShowCurrencyPicker(true)}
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
          {t('wiseImport.preview.selected', { count: p.selected.size })}
        </Text>
        {(preview.skipped ?? 0) > 0 && (
          <Text style={styles.previewHeaderSkipped}>
            {t('wiseImport.preview.skipped', { count: preview.skipped })}
          </Text>
        )}
      </View>

      <ImportCheckedCard confirmedCount={p.confirmedCount} value={p.markChecked} onChange={p.setMarkChecked} />

      <ImportAccountsCard
        shares={p.shares}
        currentAccountId={accounts[0]?.id}
        currentName={accounts[0]?.name ?? ''}
        onKeepAllHere={p.keepAllHere}
      />

      {p.suggestions.length > 0 && (
        <Text style={styles.selectionSummary} testID="import-selection-summary">
          {t('bankImport.transfers.previewSummary', { ...p.selectionSummary })}
        </Text>
      )}

      <FlatList
        data={p.effectiveRows}
        keyExtractor={(r) => String(r.idx)}
        renderItem={({ item }) => (
          <ImportPreviewRow
            item={item}
            checked={p.selected.has(item.idx)}
            isTransfer={p.transferRowIdxs.has(item.idx)}
            locale={locale}
            onToggle={p.toggle}
            onDeselect={p.deselectRow}
            recorded={p.isRecorded(item)}
            recordedIn={recordedIn(item)}
            targetLabel={targetLabel(item)}
            onEditTarget={setEditing}
          />
        )}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          p.suggestions.length > 0 ? (
            <TransferSuggestionsSection
              suggestions={p.suggestions}
              rowsByIdx={p.rowsByIdx}
              acceptedRowIdxs={p.transferRowIdxs}
              onSetAccepted={p.handleSetTransferAccepted}
              locale={locale}
            />
          ) : null
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      <ImportPreviewFooter
        selectedCount={p.selected.size}
        committing={p.committing}
        confirmCount={p.markChecked ? p.confirmedCount : 0}
        onImport={p.handleImport}
      />

      {editing && editingTarget && (
        <ImportRowTargetSheet
          key={editing.idx}
          row={editing}
          target={editingTarget}
          accounts={accounts}
          payeeCount={p.payeeCount(editing)}
          onSave={(target, wholePayee) => {
            p.setRowTarget(editing, target, wholePayee);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}

      <ImportCurrencyPickerModal
        visible={p.showCurrencyPicker}
        currentCode={p.currencyOverride ?? preview.currencyAssumed}
        onSelect={(code) => {
          p.setCurrencyOverride(code);
          p.setShowCurrencyPicker(false);
        }}
        onClose={() => p.setShowCurrencyPicker(false)}
      />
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
  selectionSummary: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[4],
    paddingBottom: theme.spacing[2],
  },
  rowLabel: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    flex: 1,
  },
});
