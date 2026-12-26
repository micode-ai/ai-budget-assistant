import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFileDrop } from '@/hooks/useFileDrop';
import { previewStatement } from '@/features/import/previewStatement';
import { useAccountStore } from '@/stores/accountStore';
import { useImportStore } from '@/stores/importStore';
import { showAlert } from '@/utils/alert';
import { droppedObjectUrl } from './droppedObjectUrl';
import { routeDroppedFiles, STATEMENT_MAX_BYTES } from './fileDropRouting';

export interface DroppedReceipt {
  uri: string;
  name: string;
  mimeType: string;
  size: number;
}

/**
 * A file dropped on the desktop transactions screen: a statement opens the import preview, an
 * image opens the receipt card, a PDF can be either so the user says which.
 */
export function useTransactionsFileDrop(canEdit: boolean) {
  const { t } = useTranslation();
  const [receipt, setReceipt] = useState<DroppedReceipt | null>(null);
  const [reading, setReading] = useState(false);
  const readingRef = useRef(false);

  const openReceipt = (file: File) =>
    setReceipt({
      uri: droppedObjectUrl('receipt', file),
      name: file.name,
      mimeType: file.type,
      size: file.size,
    });

  const openStatement = async (file: File) => {
    if (file.size > STATEMENT_MAX_BYTES) {
      showAlert(t('common.error'), t('fileDrop.statementTooLarge'));
      return;
    }
    if (readingRef.current) return;
    readingRef.current = true;
    setReading(true);
    const accountId = useAccountStore.getState().currentAccountId;
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    // What the import hub does on mount, which this path skips.
    useImportStore.getState().reset();
    useImportStore.getState().setOrigin(null);
    try {
      await previewStatement(
        {
          uri: droppedObjectUrl('statement', file),
          name: file.name,
          type: isPdf ? 'application/pdf' : 'text/csv',
        },
        { isStale: () => useAccountStore.getState().currentAccountId !== accountId },
      );
    } finally {
      readingRef.current = false;
      setReading(false);
    }
  };

  const handleFiles = (files: File[]) => {
    const routed = routeDroppedFiles(files);
    if (!routed.file) {
      showAlert(t('common.error'), t('fileDrop.unsupported'));
      return;
    }
    const { file, kind, skipped } = routed;
    const open = () => {
      if (kind === 'statement') void openStatement(file);
      else if (kind === 'image') openReceipt(file);
      else {
        showAlert(t('fileDrop.pdfTitle'), file.name, [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('fileDrop.pdfStatement'), onPress: () => void openStatement(file) },
          { text: t('fileDrop.pdfReceipt'), onPress: () => openReceipt(file) },
        ]);
      }
    };
    if (skipped === 0) {
      open();
      return;
    }
    showAlert(t('fileDrop.oneFileTitle'), t('fileDrop.oneFileBody', { name: file.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm'), onPress: open },
    ]);
  };

  const { dropRef, dragOver } = useFileDrop({ onFiles: handleFiles, blocked: !canEdit || reading });

  return { dropRef, dragOver, reading, receipt, closeReceipt: () => setReceipt(null) };
}
