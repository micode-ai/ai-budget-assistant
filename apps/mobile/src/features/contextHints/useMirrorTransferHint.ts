import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { MirrorPair } from '@budget/shared-types';
import { useAccountStore } from '../../stores/accountStore';
import { useContextHintStore } from '../../stores/contextHintStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useWalletStore } from '../../stores/walletStore';
import type { TransferPrefill } from '../wallet/transferPrefill';
import type { HintSlot } from './hintTypes';
import {
  mirrorHintFor,
  mirrorHintText,
  mirrorPairsFor,
  mirrorSides,
  mirrorSubject,
  mirrorTransferPrefill,
  pairCoveredByTransfer,
  transferValuesFromPair,
  type MirrorLocalRow,
  type MirrorRowKind,
} from './mirrorTransfer';
import { runMirrorTransfer } from './runMirrorTransfer';
import { selectHint } from './selectHint';
import { useContextHints } from './useContextHints';
import { useHintSilence } from './useHintSilence';

export interface MirrorTransferHintView {
  text: string;
  actionLabel: string;
  onAction: () => void;
  onDismiss: () => void;
}

/** Props for `MirrorTransferSheet` (hidden while `pair` is null). */
export interface MirrorTransferSheetProps {
  pair: MirrorPair | null;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onEdit: () => void;
}

export interface MirrorTransferHintOptions {
  slot: HintSlot;
  /**
   * Detail screens: this row and its kind — the pair whose row of `kind` it is. Omit both on the
   * wallet, which offers the first pair whose current-account row the device still holds unchanged.
   */
  kind?: MirrorRowKind;
  local?: MirrorLocalRow | null;
  /** The pair was recorded and both rows deleted (a detail screen closes itself). */
  onDone?: () => void;
  /** "Edit before saving": open `/wallet/transfer` with these params (the host decides push/replace). */
  openTransferForm: (prefill: TransferPrefill) => void;
}

/**
 * H8 for one surface: the caption (a write hint — hidden for viewers, archived trips and the demo
 * account) and the confirm sheet it opens. Nothing changes until the user confirms in the sheet;
 * the action is `runMirrorTransfer` (transfer first, then the other account's row, then this one).
 * Decided only from the hints answer stamped for the current account.
 */
export function useMirrorTransferHint({ slot, kind, local, onDone, openTransferForm }: MirrorTransferHintOptions): {
  view: MirrorTransferHintView | null;
  sheet: MirrorTransferSheetProps;
} {
  const { t } = useTranslation();
  const { data } = useContextHints();
  const accountId = useAccountStore((s) => s.currentAccountId);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();
  const expenses = useExpenseStore((s) => s.expenses);
  const incomes = useIncomeStore((s) => s.incomes);
  const transfers = useWalletStore((s) => s.transfers);
  const [open, setOpen] = useState<MirrorPair | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const localId = local?.id;
  const localServerId = local?.serverId;
  const localClientId = local?.clientId;
  const localAmount = local?.amount;
  const localCurrency = local?.currencyCode;

  const pair = useMemo(() => {
    if (!accountId) return null;
    // A pair a transfer the device knows already covers is never offered (a `partial` here or a
    // transfer recorded on another device).
    const pairs = mirrorPairsFor(data, accountId).filter((p) => !pairCoveredByTransfer(p, transfers));
    let shown: MirrorPair[];
    if (kind) {
      const row = localId
        ? { id: localId, serverId: localServerId, clientId: localClientId, amount: localAmount, currencyCode: localCurrency }
        : null;
      const p = mirrorHintFor(pairs, row, kind);
      shown = p ? [p] : [];
    } else {
      // Wallet: only a pair whose current-account row the device holds, still with the paired
      // amount (an entry deleted or edited since the answer is not offered).
      shown = pairs.filter((p) => {
        const sides = mirrorSides(p, accountId);
        if (!sides) return false;
        const rows: MirrorLocalRow[] = sides.local.kind === 'expense' ? expenses : incomes;
        return rows.some((r) => mirrorHintFor([p], r, sides.local.kind) === p);
      });
    }
    const hint = selectHint(
      shown.map((p) => ({ id: 'mirrorTransfer' as const, slot, subject: mirrorSubject(p), write: true })),
      dismissed,
      silence,
    );
    return hint ? shown.find((p) => mirrorSubject(p) === hint.subject) ?? null : null;
  }, [data, accountId, kind, localId, localServerId, localClientId, localAmount, localCurrency, expenses, incomes, transfers, slot, dismissed, silence]);

  const onAction = useCallback(() => {
    if (pair) setOpen(pair);
  }, [pair]);
  const onDismiss = useCallback(() => {
    if (pair) useContextHintStore.getState().dismiss('mirrorTransfer', mirrorSubject(pair));
  }, [pair]);

  const onClose = useCallback(() => {
    if (!busyRef.current) setOpen(null);
  }, []);

  const onConfirm = useCallback(() => {
    const p = open;
    if (!p || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    // `runMirrorTransfer` never rejects, but the busy flag is released in `finally` regardless, so
    // the sheet (not dismissable while busy) can never stay wedged.
    void runMirrorTransfer(p, transferValuesFromPair(p), t)
      .then((outcome) => {
        setOpen(null);
        if (outcome === 'done') onDone?.();
      })
      .catch((e) => {
        console.warn('[mirrorTransfer] action failed:', e);
        setOpen(null);
      })
      .finally(() => {
        busyRef.current = false;
        setBusy(false);
      });
  }, [open, t, onDone]);

  const onEdit = useCallback(() => {
    const p = open;
    if (!p || busyRef.current) return;
    setOpen(null);
    openTransferForm(mirrorTransferPrefill(p));
  }, [open, openTransferForm]);

  const text = pair && accountId ? mirrorHintText(pair, accountId, t) : '';
  const actionLabel = t('contextHints.mirrorAction');
  const view = useMemo(
    () => (pair ? { text, actionLabel, onAction, onDismiss } : null),
    [pair, text, actionLabel, onAction, onDismiss],
  );
  const sheet = useMemo(
    () => ({ pair: open, busy, onClose, onConfirm, onEdit }),
    [open, busy, onClose, onConfirm, onEdit],
  );
  return { view, sheet };
}
