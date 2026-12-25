import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import {
  buildVaultQuery,
  incomeVaultFilters,
  mergeIncomeVaultPages,
  type IncomeVaultItem,
  type ReceiptVaultFilters,
} from '@/features/receipt/receiptVault';

/**
 * The vault's income files, on the same filters as the receipts. Loads only while the Income
 * tab is open. A failed load sets `error` and never reads as "no files".
 */
export function useIncomeVault(filters: ReceiptVaultFilters, enabled: boolean) {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const [items, setItems] = useState<IncomeVaultItem[]>([]);
  const [total, setTotal] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const pageRef = useRef(1);
  const seq = useRef(0);
  // Merchant and category do not apply here, so changing them must not reload.
  const query = buildVaultQuery(incomeVaultFilters(filters), 1);

  const load = useCallback(async (page: number, base: string) => {
    const mine = ++seq.current;
    setLoading(true);
    setError(false);
    try {
      const res = await api.listIncomeVault(base.replace(/^page=1(?=&|$)/, `page=${page}`));
      if (mine !== seq.current) return;
      pageRef.current = page;
      setItems((prev) => (page === 1 ? res.data : mergeIncomeVaultPages(prev, res.data)));
      setTotal(res.pagination.total);
      setHasNext(res.pagination.hasNext);
      setLoaded(true);
    } catch (e) {
      if (mine !== seq.current) return;
      console.warn('[incomeVault] load failed:', e instanceof Error ? e.message : String(e));
      setError(true);
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Drop rows (and any answer in flight) first: they may belong to another account.
    seq.current++;
    setItems([]);
    setLoaded(false);
    setHasNext(false);
    setError(false);
    setLoading(false);
    if (!enabled) return;
    const t = setTimeout(() => void load(1, query), 300);
    return () => clearTimeout(t);
  }, [query, accountId, enabled, load]);

  const refresh = useCallback(() => load(1, query), [load, query]);
  const loadMore = useCallback(() => {
    if (hasNext && !loading) void load(pageRef.current + 1, query);
  }, [hasNext, loading, load, query]);

  return { items, total, loading, error, loaded, refresh, loadMore };
}
