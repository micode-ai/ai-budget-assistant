import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import {
  buildVaultQuery,
  EMPTY_VAULT_FILTERS,
  mergeVaultPages,
  type ReceiptVaultFilters,
  type ReceiptVaultItem,
  type ReceiptVaultMerchant,
} from '@/features/receipt/receiptVault';

/**
 * Receipt vault data: filters, paging and refresh. A failed load sets `error` and keeps the
 * rows already shown — it must never read as "no receipts" (see web-data-loading).
 */
export function useReceiptVault() {
  const accountId = useAccountStore((s) => s.currentAccountId);
  const [filters, setFilters] = useState<ReceiptVaultFilters>(EMPTY_VAULT_FILTERS);
  const [items, setItems] = useState<ReceiptVaultItem[]>([]);
  const [total, setTotal] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [merchants, setMerchants] = useState<ReceiptVaultMerchant[]>([]);
  const pageRef = useRef(1);
  const seq = useRef(0);

  const load = useCallback(
    async (page: number, f: ReceiptVaultFilters) => {
      const mine = ++seq.current;
      setLoading(true);
      setError(false);
      try {
        const res = await api.listReceipts(buildVaultQuery(f, page));
        if (mine !== seq.current) return;
        pageRef.current = page;
        setItems((prev) => (page === 1 ? res.data : mergeVaultPages(prev, res.data)));
        setTotal(res.pagination.total);
        setHasNext(res.pagination.hasNext);
        setLoaded(true);
      } catch (e) {
        if (mine !== seq.current) return;
        console.warn('[receiptVault] load failed:', e instanceof Error ? e.message : String(e));
        setError(true);
      } finally {
        if (mine === seq.current) setLoading(false);
      }
    },
    [],
  );

  // Debounced reload on filter or account change.
  useEffect(() => {
    setItems([]);
    setLoaded(false);
    const t = setTimeout(() => void load(1, filters), 300);
    return () => clearTimeout(t);
  }, [filters, accountId, load]);

  // The merchant choices: per account, and a failure only leaves the picker empty.
  useEffect(() => {
    let cancelled = false;
    setMerchants([]);
    api
      .listReceiptMerchants()
      .then((list) => {
        if (!cancelled) setMerchants(Array.isArray(list) ? list : []);
      })
      .catch((e) => console.warn('[receiptVault] merchants unavailable:', e instanceof Error ? e.message : String(e)));
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  const refresh = useCallback(() => load(1, filters), [load, filters]);
  const loadMore = useCallback(() => {
    if (hasNext && !loading) void load(pageRef.current + 1, filters);
  }, [hasNext, loading, load, filters]);

  return { filters, setFilters, items, total, loading, error, loaded, refresh, loadMore, merchants };
}
