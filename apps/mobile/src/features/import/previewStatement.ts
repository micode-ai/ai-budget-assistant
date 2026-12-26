import { router } from 'expo-router';
import i18n from '@/i18n';
import { PdfPasswordCancelledError, withPdfPassword } from '@/features/pdfPassword/withPdfPassword';
import { api } from '@/services/api';
import { isTierRequiredError } from '@/services/importErrors';
import { useImportStore, type ImportFileAsset } from '@/stores/importStore';
import { useUpgradeStore } from '@/stores/upgradeStore';
import { showAlert } from '@/utils/alert';

/**
 * Sends a picked or dropped statement to the preview endpoint and opens the preview screen. The
 * one path behind the import hub and a drop on the desktop transactions screen. Never throws.
 */
export async function previewStatement(
  file: ImportFileAsset,
  opts: { bankId?: string; mappingId?: string; isStale?: () => boolean } = {},
): Promise<void> {
  const { bankId, mappingId, isStale } = opts;
  const store = useImportStore.getState();
  store.setFileAsset(file);
  store.setPickedBankId(bankId ?? null);
  store.setPickedMappingId(mappingId ?? null);

  try {
    const { value: preview, password } = await withPdfPassword(
      (password) => api.importBankPreview(file, { bankId, mappingId, password }),
      { fileName: file.name },
    );
    if (isStale?.()) return;
    useImportStore.getState().setFilePassword(password);
    useImportStore.getState().setPreview(preview);
    router.push('/settings/import/preview');
  } catch (err) {
    if (isStale?.() || err instanceof PdfPasswordCancelledError) return;
    if (isTierRequiredError(err)) {
      useUpgradeStore.getState().show(i18n.t('bankImport.aiPdfPaywall'), err.requiredTier ?? 'pro');
      return;
    }
    showAlert(i18n.t('bankImport.error.parseFailed'), err instanceof Error ? err.message : String(err));
  }
}
