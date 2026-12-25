import { useState } from 'react';
import type { VaultMode } from '@/features/receipt/receiptVault';
import { useReceiptVault } from './useReceiptVault';
import { useIncomeVault } from './useIncomeVault';

/** State of the whole vault screen: the tab, one set of filters and both lists. */
export function useVaultScreen() {
  const [mode, setMode] = useState<VaultMode>('expenses');
  const [includeIncome, setIncludeIncome] = useState(false);
  const receipts = useReceiptVault();
  const income = useIncomeVault(receipts.filters, mode === 'income');
  return { mode, setMode, includeIncome, setIncludeIncome, receipts, income };
}
