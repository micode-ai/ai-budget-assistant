import { useCallback, useState } from 'react';
import { api } from '@/services/api';
import { shareFile } from '@/services/fileExport';
import { buildVaultQuery, type ReceiptVaultFilters } from '@/features/receipt/receiptVault';

export type ReceiptExportMessage =
  | { kind: 'failed' | 'none' | 'encrypted' }
  | { kind: 'truncated' | 'skippedEncrypted'; count: number }
  | null;

/**
 * Exports the vault's CURRENT filters as one ZIP: native opens the share sheet, web downloads
 * (`fileExport` picks the platform). A failure is a message, never silence.
 */
export function useReceiptVaultExport(filters: ReceiptVaultFilters) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<ReceiptExportMessage>(null);

  const run = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await api.exportReceiptsZip(buildVaultQuery(filters, 1));
      const shared = await shareFile(res.blob, res.fileName);
      if (shared.status === 'error') {
        setMessage({ kind: 'failed' });
      } else if (res.truncated) {
        setMessage({ kind: 'truncated', count: 100 });
      } else if (res.skippedEncrypted > 0) {
        setMessage({ kind: 'skippedEncrypted', count: res.skippedEncrypted });
      }
    } catch (e) {
      const err = e as { status?: number; code?: string; message?: string };
      console.warn('[receiptVault] export failed:', err?.message ?? String(e));
      if (err?.status === 404) setMessage({ kind: 'none' });
      else if (err?.status === 409 && err?.code === 'RECEIPT_EXPORT_ENCRYPTED') setMessage({ kind: 'encrypted' });
      else setMessage({ kind: 'failed' });
    } finally {
      setBusy(false);
    }
  }, [busy, filters]);

  return { busy, message, run };
}
