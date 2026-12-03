import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { CreateWishlistItemDto, WishlistItem } from '@budget/shared-types';
import { toIntlLocale } from '@budget/shared-utils';
import { useWishlistStore } from '@/stores/wishlistStore';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { showAlert } from '@/utils/alert';
import { savedEntries, splitOpenItems, verdictText } from './wishlistDisplay';

/** How often the countdowns re-render. A minute is the smallest unit they show. */
const TICK_MS = 30_000;

/**
 * Everything the wishlist screen shows and does, for both layouts. Called in
 * `WishlistView` ABOVE the 1024 split and passed down, so a resize never
 * remounts it (desktop-chat-screen's rule) and a half-typed add form survives.
 */
export function useWishlistScreen() {
  const { t, i18n } = useTranslation();
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const canEdit = useAccountStore((s) => s.canEdit());
  const baseCurrency = useAuthStore((s) => s.user?.currencyCode) || 'USD';
  const summary = useWishlistStore((s) => s.summary);
  const loaded = useWishlistStore((s) => s.loaded);
  const isLoading = useWishlistStore((s) => s.isLoading);
  const error = useWishlistStore((s) => s.error);
  const busyIds = useWishlistStore((s) => s.busyIds);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(() => {
    setNow(Date.now());
    return useWishlistStore.getState().load();
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // An account switch resets the store (accountStore teardown); load the new account's list.
  // The first run is the focus effect's job, so only a CHANGE of account loads here.
  const seenAccount = useRef(currentAccountId);
  useEffect(() => {
    if (seenAccount.current === currentAccountId) return;
    seenAccount.current = currentAccountId;
    if (currentAccountId) void load();
  }, [currentAccountId, load]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const { waiting, ready } = useMemo(() => splitOpenItems(summary?.items ?? [], now), [summary, now]);
  const saved = useMemo(() => savedEntries(summary?.savedByWaiting), [summary]);

  const formatDate = useCallback(
    (iso: string) => {
      const d = new Date(iso);
      return Number.isNaN(d.getTime())
        ? iso
        : d.toLocaleDateString(toIntlLocale(i18n.language), { day: 'numeric', month: 'short' });
    },
    [i18n.language],
  );

  const verdictFor = useCallback(
    (item: WishlistItem) => verdictText(item.affordability, t, formatDate),
    [t, formatDate],
  );

  const failed = useCallback(
    (e: unknown) => {
      // 409: decided on another device or by a double tap — the refetch shows the truth.
      const status = (e as { status?: number })?.status;
      if (status === 409 || status === 404) {
        void load();
        return;
      }
      if (e instanceof Error && e.message === 'busy') return;
      showAlert(t('common.error'), t('wishlist.actionFailed'));
    },
    [t, load],
  );

  const onCreate = useCallback(
    async (dto: CreateWishlistItemDto): Promise<boolean> => {
      try {
        await useWishlistStore.getState().create(dto);
        return true;
      } catch {
        showAlert(t('common.error'), t('wishlist.addFailed'));
        return false;
      }
    },
    [t],
  );

  /** Buy resolves the item and hands off to the normal expense form, prefilled — the API books nothing. */
  const onBuy = useCallback(
    async (item: WishlistItem) => {
      try {
        await useWishlistStore.getState().buy(item.id);
        router.push({
          pathname: '/expense/new',
          params: { amount: String(item.price), description: item.name, currencyCode: item.currency },
        });
      } catch (e) {
        failed(e);
      }
    },
    [failed],
  );

  const onDrop = useCallback(
    (item: WishlistItem) => {
      showAlert(t('wishlist.dropConfirmTitle'), t('wishlist.dropConfirmBody', { name: item.name }), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('wishlist.drop'),
          onPress: () => {
            useWishlistStore.getState().drop(item.id).catch(failed);
          },
        },
      ]);
    },
    [t, failed],
  );

  const onDelete = useCallback(
    (item: WishlistItem) => {
      showAlert(t('wishlist.deleteConfirmTitle'), t('wishlist.deleteConfirmBody', { name: item.name }), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: () => {
            useWishlistStore.getState().remove(item.id).catch(failed);
          },
        },
      ]);
    },
    [t, failed],
  );

  return {
    loaded,
    isLoading,
    error,
    retry: load,
    now,
    canEdit,
    baseCurrency,
    waiting,
    ready,
    saved,
    droppedCount: summary?.droppedCount ?? 0,
    busyIds,
    verdictFor,
    onCreate,
    onBuy,
    onDrop,
    onDelete,
  };
}

export type WishlistScreenData = ReturnType<typeof useWishlistScreen>;
