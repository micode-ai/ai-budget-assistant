/**
 * `addExpense`: the SQLite-first create and its fire-and-forget push.
 */
import { Platform } from 'react-native';
import type { Expense, ExpenseCategorySplit, ExpenseItem, SyncStatus, CreateExpenseDto } from '@budget/shared-types';
import { generateUUID } from '@budget/shared-utils';
import { changedDuringPush } from './pullProtection';
import { insertExpense, updateExpenseInDb, setExpenseServerId, softDeleteExpenseInDb, saveReceiptImageLocally } from '@/db/expenseRepository';
import { saveReceiptPartsLocally } from '@/db/receiptPartsRepository';
import { buildReceiptImageFields } from '@/features/receipt/receiptParts';
import { insertExpenseItems, replaceItemsForExpense } from '@/db/expenseItemRepository';
import { insertExpenseTag } from '@/db/tagRepository';
import { drainEntityQueue } from './entityQueue';
import { addExpenseToProject } from '@/db/projectRepository';
import * as tripExpenseShareRepository from '@/db/tripExpenseShareRepository';
import { api } from '@/services/api';
import { maybeEncrypt } from '@/services/encryptionHelper';
import { markReadable } from '@/services/readableRows';
import { lineDiscountOf } from '@/features/expenses/itemDiscount';
import { insertSplit } from '@/db/splitRepository';
import { categoryPushRef } from '@/features/categories/categoryPushRef';
import { childCategoryRef } from './expenseResend';
import { forgetUnsentCreate, keepUnsentCreate } from './unsentCreates';
import { useAccountStore } from './accountStore';
import { useCategoryStore } from './categoryStore';
import { useGamificationStore } from './gamificationStore';
import type { ExpenseState, ExpenseSet, ExpenseGet } from './expenseStore.types';

/** What the create sends on top of `CreateExpenseDto`, which does not declare these. */
type CreateBody = CreateExpenseDto &
  Partial<Pick<Expense, 'merchant' | 'isRecurring' | 'recurringId' | 'recurringPeriod' | 'recurringEndsOn'>> & {
    splits?: { categoryId: string; amount: number; percentage: number; notes?: string }[];
    encryptedPayload?: string;
    encryptionKeyVersion?: number;
  };

type Actions = Pick<
  ExpenseState,
  | 'addExpense'
>;

export function createExpenseCreateAction(set: ExpenseSet, get: ExpenseGet): Actions {
  return {
    addExpense: async (expenseData) => {
      const { items, receiptImageBase64, receiptImageParts, receiptMimeType, receiptFingerprint, scanAttestation, mergeWithExpenseId, tagIds, projectId, splits, shares, splitType, ...coreData } = expenseData;
      const id = generateUUID();
      const now = new Date();
      const accountId = useAccountStore.getState().currentAccountId || '';

      const localSplits: ExpenseCategorySplit[] = (splits ?? []).map((s) => ({
        id: generateUUID(),
        expenseId: id,
        categoryId: s.categoryId,
        amount: s.amount,
        percentage: s.percentage,
        notes: s.notes,
        createdAt: now,
        updatedAt: now,
        isDeleted: false,
        syncVersion: 0,
      }));

      const newExpense: Expense = {
        ...coreData,
        ...(localSplits.length > 0 ? { splits: localSplits } : {}),
        id,
        localId: id,
        accountId,
        projectId,
        tagIds,
        createdAt: now,
        updatedAt: now,
        syncStatus: 'pending' as SyncStatus,
        syncVersion: 0,
        isDeleted: false,
      };

      set((state) => ({
        expenses: [newExpense, ...state.expenses],
      }));

      // Await local SQLite writes so data is persisted before navigation
      await insertExpense(newExpense);
      for (const split of localSplits) await insertSplit(split);

      // A receipt replacing the bank's (or a hand-entered) copy of the same purchase: hide that
      // row now; the server folds it into this one when the create lands and
      // the next pull confirms the soft-delete on every device.
      if (mergeWithExpenseId) {
        const bankRow = get().expenses.find(
          (e) =>
            e.id !== id &&
            (e.id === mergeWithExpenseId || e.serverId === mergeWithExpenseId || e.clientId === mergeWithExpenseId),
        );
        if (bankRow) {
          set((state) => ({ expenses: state.expenses.filter((e) => e.id !== bankRow.id) }));
          softDeleteExpenseInDb(bankRow.id, now).catch((e) =>
            console.warn('[expenseStore] addExpense: bank copy soft-delete deferred:', e),
          );
        }
      }

      // Trip expense shares (Group Trip Wallet): only present when the expense
      // was created with a split — a no-op for every other expense create.
      if (shares && shares.length > 0) {
        await tripExpenseShareRepository.deleteAllSharesForExpense(id);
        await tripExpenseShareRepository.bulkInsertShares(
          shares.map((s) => ({
            id: `${id}:${s.userId}`,
            expenseId: id,
            userId: s.userId,
            shareType: splitType ?? 'equal',
            shareAmount: s.value, // exact resolution happens server-side; local copy is a best-effort mirror for offline display
            createdAt: now.toISOString(),
          })),
        );
      }

      if (tagIds && tagIds.length > 0) {
        for (const tagId of tagIds) {
          await insertExpenseTag({
            id: generateUUID(),
            expenseId: id,
            tagId,
            createdAt: now,
            updatedAt: now,
            isDeleted: false,
            syncVersion: 0,
          });
        }
      }

      if (projectId) {
        await addExpenseToProject({
          id: generateUUID(),
          projectId,
          expenseId: id,
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
          syncVersion: 0,
        });
      }

      // Long receipt: parts 2..N go everywhere part 1 goes, and only with it
      // (see buildReceiptImageFields) — locally here, and in the create below.
      // Parts BEFORE part 1: a concurrent syncPendingExpenses that sees part 1
      // must also see its parts (part 1 alone would wipe them on the server);
      // parts without part 1 are never sent.
      const receiptFields = buildReceiptImageFields(receiptImageBase64, receiptImageParts, receiptMimeType);
      if (receiptFields.receiptImageParts) {
        await saveReceiptPartsLocally(id, receiptFields.receiptImageParts);
      }
      if (receiptFields.receiptImageBase64) {
        await saveReceiptImageLocally(id, receiptFields.receiptImageBase64, receiptFields.receiptMimeType);
      }

      if (items && items.length > 0) {
        const expenseItems: ExpenseItem[] = items.map((item, index) => ({
          id: generateUUID(),
          localId: generateUUID(),
          expenseId: id,
          description: item.description,
          canonicalName: item.canonicalName,
          quantity: item.quantity ?? 1,
          unitPrice: item.unitPrice ?? 0,
          totalPrice: item.totalPrice,
          sortOrder: item.sortOrder ?? index,
          // The scanned line discount (ABA-986). Stored AND sent in the create
          // below — the same value on both sides, so adopting the server's lines
          // later changes nothing (R13 stored null here because it was not sent).
          lineDiscount: lineDiscountOf(item),
          categoryId: item.categoryId ?? null,
          createdAt: now,
          updatedAt: now,
          isDeleted: false,
          syncStatus: 'pending' as SyncStatus,
          syncVersion: 0,
        }));

        set((state) => ({
          expenseItems: { ...state.expenseItems, [id]: expenseItems },
        }));

        await insertExpenseItems(expenseItems);
      }

      // Fire-and-forget server sync
      const catStore = useCategoryStore.getState();
      // Item-level categoryId (receipt category splits, ABA) addresses a
      // category by the client's own local id — resolved to its name the same
      // way the top-level category and each split's categoryId already are,
      // since a just-created-locally category has no server row yet and would
      // fail a raw-id lookup server-side.
      const sanitizedItems = () => items?.map((item) => ({
        description: item.description,
        canonicalName: item.canonicalName,
        quantity: Math.max(0, item.quantity ?? 1),
        unitPrice: Math.max(0, item.unitPrice ?? 0),
        totalPrice: Math.max(0, item.totalPrice ?? 0),
        ...(lineDiscountOf(item) != null ? { lineDiscount: lineDiscountOf(item)! } : {}),
        sortOrder: item.sortOrder,
        categoryId: childCategoryRef(item.categoryId),
      }));
      // For the retry, should this first push fail.
      const web = Platform.OS === 'web' ? { tagIds, projectId, splits, shares, splitType, receipt: receiptFields } : {};
      keepUnsentCreate(id, { receiptFingerprint, scanAttestation, mergeWithExpenseId, ...web });

      // Mark as syncing immediately to prevent syncPendingExpenses from picking it up
      set((state) => ({
        expenses: state.expenses.map((e) =>
          e.id === id ? { ...e, syncStatus: 'synced' as SyncStatus } : e
        ),
      }));

      markReadable('expense', id);
      maybeEncrypt('expense', {
        description: newExpense.description,
        notes: newExpense.notes,
        merchant: newExpense.merchant,
        amount: newExpense.amount,
        discountAmount: newExpense.discountAmount,
        debtContactName: newExpense.debtContactName,
        locationName: newExpense.location?.name,
        locationLat: newExpense.location?.lat,
        locationLng: newExpense.location?.lng,
      }, accountId, { patient: true }).then(({ payload: encPayload, encryptedPayload, encryptionKeyVersion }) => {
        // Not before: the unlock question may stay open, and a row stored as synced is never resent.
        // Not after an edit either: this push carries the values from before it.
        if (!changedDuringPush(newExpense, [newExpense], get().expenses)) {
          updateExpenseInDb(id, {}, new Date(), 'synced').catch(() => {});
        }
        const body: CreateBody = {
          localId: id,
          amount: encPayload.amount,
          discountAmount: encPayload.discountAmount,
          // Deliberately NOT through encPayload: depositAmount is in neither
          // ENCRYPTION_FIELDS tier and is not fed to maybeEncrypt, so a tier-2
          // account stores its deposit in clear. Known gap — see CLAUDE.md.
          depositAmount: newExpense.depositAmount,
          tipAmount: newExpense.tipAmount,
          paymentMethod: newExpense.paymentMethod ?? undefined,
          paymentCard: newExpense.paymentCard ?? undefined,
          isPrivate: newExpense.isPrivate,
          privateUntil: newExpense.privateUntil,
          currencyCode: newExpense.currencyCode,
          description: encPayload.description,
          notes: encPayload.notes,
          merchant: encPayload.merchant,
          // For E2EE accounts the encrypted plaintext comes back zeroed (numbers) /
          // nulled (strings) — use encPayload values directly, never fall back to the
          // plaintext name (that would leak an encrypted field).
          location: newExpense.location
            ? {
                lat: (encPayload.locationLat as number | undefined) ?? newExpense.location.lat,
                lng: (encPayload.locationLng as number | undefined) ?? newExpense.location.lng,
                name: (encPayload.locationName as string | null | undefined) ?? undefined,
              }
            : undefined,
          // Id first, the name only as the server's fallback (ABA-668). Splits
          // and items below still go by name: their DTOs carry no fallback.
          ...categoryPushRef(newExpense.categoryId, newExpense.categoryId ? catStore.getCategoryById(newExpense.categoryId) : null),
          tagIds: tagIds?.length ? tagIds : undefined,
          projectId: projectId || undefined,
          date: newExpense.date instanceof Date ? newExpense.date.toISOString() : newExpense.date,
          source: newExpense.source,
          externalRef: newExpense.externalRef,
          items: sanitizedItems(),
          // Part 1 and parts 2..N in ONE create: a create carrying the image
          // without parts deletes the stored parts on the server.
          ...receiptFields,
          // Neither is stored in SQLite: a retry carries them only while the app stays
          // open (`unsentCreates`), after a restart it goes without.
          receiptFingerprint,
          scanAttestation,
          mergeWithExpenseId,
          splits: splits?.length ? splits.map(s => ({ ...s, categoryId: childCategoryRef(s.categoryId) || s.categoryId })) : undefined,
          isDebt: newExpense.isDebt || undefined,
          isDebtRepayment: newExpense.isDebtRepayment || undefined,
          debtContactName: encPayload.debtContactName,
          debtDueDate: newExpense.debtDueDate instanceof Date ? newExpense.debtDueDate.toISOString() : newExpense.debtDueDate,
          relatedDebtIncomeId: newExpense.relatedDebtIncomeId,
          isRecurring: newExpense.isRecurring || undefined,
          recurringId: newExpense.recurringId,
          recurringPeriod: newExpense.recurringPeriod,
          recurringEndsOn: newExpense.recurringEndsOn ?? undefined,
          splitType,
          shares,
          paidByUserId: newExpense.paidByUserId as string | undefined,
          encryptedPayload,
          encryptionKeyVersion,
        };
        // A tag made in this very form goes first: the server skips a link to a tag it does not have.
        if (tagIds?.length) return drainEntityQueue(accountId).then(() => api.createExpense(body, { accountId }));
        return api.createExpense(body, { accountId });
      }).then((created) => {
        forgetUnsentCreate(id);
        // Persist the server PK so anomaly-alert / push deep-links (which address the
        // expense by its SERVER id) can resolve this locally-created row immediately,
        // without waiting for the next full pull to backfill serverId.
        // The response also carries the line items the server created, under
        // the real ids that are the only ones it accepts in a split's
        // `itemIds`. Adopting them here makes a freshly scanned receipt
        // splittable by item straight away, instead of only after some later
        // load happens to refetch it. Same move as `serverId` below, one level
        // down — and the reason the lines are replaced rather than merged is in
        // replaceItemsForExpense's docstring.
        const createdItems = Array.isArray(created?.items) ? created.items : [];
        if (createdItems.length > 0) {
          const now = new Date();
          const adopted: ExpenseItem[] = createdItems.map((si, index) => ({
            id: si.id,
            localId: si.id,
            expenseId: id,
            description: si.description,
            canonicalName: si.canonicalName ?? undefined,
            quantity: si.quantity ?? 1,
            unitPrice: Number(si.unitPrice ?? 0),
            totalPrice: Number(si.totalPrice ?? 0),
            sortOrder: si.sortOrder ?? index,
            // Child costs: the line's own discount and category, as the server holds them.
            lineDiscount: si.lineDiscount != null ? Number(si.lineDiscount) : null,
            categoryId: si.categoryId ?? null,
            isDeleted: si.isDeleted || false,
            syncStatus: 'synced' as SyncStatus,
            syncVersion: si.syncVersion ?? 0,
            createdAt: si.createdAt ? new Date(si.createdAt) : now,
            updatedAt: si.updatedAt ? new Date(si.updatedAt) : now,
          }));
          // Child costs: the create response carries no line child, but a line may
          // have been attributed on the confirm card meanwhile. Keep it in memory by
          // position (`sortOrder`, the key the SQLite replace below uses too).
          set((state) => {
            const previousChild = new Map(
              (state.expenseItems[id] ?? []).map((it) => [it.sortOrder, it.childId] as const),
            );
            const withChildren = adopted.map((it) =>
              previousChild.get(it.sortOrder) ? { ...it, childId: previousChild.get(it.sortOrder) } : it,
            );
            return { expenseItems: { ...state.expenseItems, [id]: withChildren } };
          });
          void replaceItemsForExpense(id, adopted).catch((e) =>
            console.warn('Could not adopt the server ids for the receipt lines:', e),
          );
        }

        const serverPk = created?.id;
        if (serverPk && serverPk !== id) {
          set((state) => ({
            expenses: state.expenses.map((exp) =>
              exp.id === id ? { ...exp, serverId: serverPk } : exp
            ),
          }));
          setExpenseServerId(id, serverPk).catch(() => {});
        }
      }).catch((e) => {
        // Revert to pending so syncPendingExpenses can retry later
        set((state) => ({
          expenses: state.expenses.map((exp) =>
            exp.id === id ? { ...exp, syncStatus: 'pending' as SyncStatus } : exp
          ),
        }));
        updateExpenseInDb(id, {}, new Date(), 'pending').catch(() => {});
        console.warn('Expense sync deferred (offline?):', e);
      });

      try { useGamificationStore.getState().checkAchievements(); } catch {}

      return newExpense;
    },
  };
}
