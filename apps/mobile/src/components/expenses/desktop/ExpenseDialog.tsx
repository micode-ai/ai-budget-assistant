import { HIDDEN_AMOUNT, isHiddenExpense } from '@/features/expenses/privateExpense';
import { PrivateExpenseSection } from '@/components/expenses/detail/PrivateExpenseSection';
import { useAuthStore } from '@/stores/authStore';
import { useRef, useState } from 'react';
import { ExpenseAmountNotes } from '@/components/expenses/detail/ExpenseAmountNotes';
import { Modal, View, Text, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import { showAlert } from '@/utils/alert';
import { useTheme, useStyles, type Theme } from '@/theme';
import { canMoveExpenseRow } from '@/features/groups/groupBudgetMirror';
import { ConvertToTransferDialog } from '@/components/shared/ConvertToTransferDialog';
import { canConvertToTransfer, convertTargets } from '@/features/convertTransfer/convertToTransfer';
import { useAccountStore } from '@/stores/accountStore';
import { Button } from '@/components/shared/Button';
import { RecurringSeriesBanner } from '@/components/expenses/detail/RecurringSeriesBanner';
import {
  ExpenseDetailsCard,
  type ExpenseDetailsCardHandle,
} from '@/components/expenses/detail/ExpenseDetailsCard';
import {
  IncomeDetailsCard,
  type IncomeDetailsCardHandle,
} from '@/components/income/detail/IncomeDetailsCard';
import { ExpenseItemsSection } from '@/components/expenses/detail/ExpenseItemsSection';
import { ReceiptSection } from '@/components/expenses/detail/ReceiptSection';
import { IncomeDocumentsSection } from '@/components/income/detail/IncomeDocumentsSection';
import { ExpenseDocumentsSection } from '@/components/expenses/detail/ExpenseDocumentsSection';
import type { DocumentsHandle } from '@/components/shared/DocumentsCard';
import { FileDropOverlay } from '@/components/shared/FileDropOverlay';
import { useFileDrop } from '@/hooks/useFileDrop';
import { LocationSection } from '@/components/expenses/detail/LocationSection';
import { FuelSection } from '@/components/expenses/detail/FuelSection';
import { UtilityReadingSection } from '@/components/utilities/UtilityReadingSection';
import { ShareTransactionSheet } from '@/components/expenses/detail/ShareTransactionSheet';
import { PetSection } from '@/components/expenses/detail/PetSection';
import type { LedgerRow } from '@/features/expenses/desktopTable';
import { TransactionCommentThreadSection } from '@/components/transactionComments/TransactionCommentThreadSection';

/** Only one instance of this dialog is ever mounted at a time (`ExpensesDesktop`
 *  conditionally renders it, and the table beneath it is unreachable while it's
 *  open), so a fixed id is safe — no `useId()` needed. */
const TITLE_ID = 'expense-dialog-title';

/**
 * Exported so `useAlertTapThrough` can hand a caller a ready-made prop bundle
 * without restating this shape — the hook decides every value in it (trip
 * context included), the call site only instantiates the element. A type-only
 * import, so nothing about the runtime graph changes.
 */
export interface ExpenseDialogProps {
  row: LedgerRow;
  onClose: () => void;
  canEdit: boolean;
  /** Group Trip Wallet: forwarded to `ExpenseDetailsCard` unchanged. A no-op
   *  (both default to falsy/empty) for every non-`trip` account, mirroring
   *  that card's own prop defaults. */
  isTripAccount?: boolean;
  tripMembers?: { userId: string; name: string }[];
  /**
   * Seeds `isEditing` at mount (Task 6 fix round 1) — the row context menu's
   * "Edit" opens the dialog straight into edit mode, the same destination
   * the pencil button reaches after one extra click, rather than navigating
   * to `expense/[id]` (decision 4 already replaced that navigation with this
   * dialog; a second, still-navigating "Edit" on the same row would have
   * been exactly the two-destinations defect decision 4 exists to prevent).
   * Defaults to `false` so every existing call site — a plain row click —
   * is unchanged. `ExpenseDetailsCard`/`IncomeDetailsCard` need no change to
   * support this: their local edit-field state is seeded from the `expense`/
   * `income` prop at declaration time regardless of `isEditing`, and their
   * own "reset fields" effect is keyed `if (!isEditing)` — a no-op on a
   * first render where `isEditing` is already `true`. Checked, not assumed,
   * by reading both cards' effect bodies.
   */
  initialEditing?: boolean;
  /** Opens the move-to-account picker. Absent hides the header action. */
  onMove?: () => void;
}

/**
 * Desktop dialog (design spec decisions 4 and 5): the desktop equivalent of
 * tapping a row to navigate to `expense/[id]`/`income/[id]`. It HOSTS the same
 * `ExpenseDetailsCard`/`IncomeDetailsCard` those two screens already use — its
 * Save button calls `handle.triggerSave()` through a ref, exactly like
 * `app/expense/[id].tsx` does — so an edit is defined in exactly one place and
 * the desktop layer cannot drift from mobile on what an edit does. Branches on
 * `row.kind`; hosting two existing cards is still hosting, never a second
 * detail implementation.
 *
 * **The expense branch also hosts `ExpenseItemsSection`/`ReceiptSection`/
 * `LocationSection`, mirroring `app/expense/[id].tsx:296-306` verbatim (same
 * three components, same conditions, same order).** Decision 4 replaced
 * *navigating* to that screen with this dialog — it did not add a second,
 * lighter path alongside a still-reachable full detail screen. So anything
 * that screen shows and this dialog omits is now unreachable from desktop at
 * all. A receipt-scanned expense (the app's flagship input path) carries line
 * items, a photo, and often a geocoded pin; hosting `ExpenseDetailsCard` alone
 * would make all three invisible on the one screen meant to be approved as
 * the reference for every other desktop screen. Income has no equivalent of
 * any of the three (no line items, no receipt image, no location) — the
 * income branch is unaffected and stays exactly as narrow as the source data.
 *
 * **Built on React Native's own `<Modal>`, not a hand-rolled overlay or a new
 * dependency.** Verified by reading react-native-web's actual shipped source
 * (`node_modules/react-native-web/dist/exports/Modal/*.js`), not assumed: on
 * web, RN's `Modal` already ships a `ModalFocusTrap` that (1) moves focus to
 * the dialog's first focusable descendant once it is shown, (2) wraps `Tab`
 * at both ends of the dialog so it can never leave, and (3) captures whatever
 * had focus at mount time and restores it on unmount, if that element is
 * still in the document. For a row click, that captured element is the row's
 * own `Pressable` — react-native-web gives every `Pressable` `tabIndex={0}`,
 * and clicking a tabbable element focuses it (before `onPress` even fires) —
 * so "restore focus to the row that opened it" falls out of using `Modal`
 * rather than needing bespoke `document.activeElement` bookkeeping here.
 * `ModalContent` also sets `role="dialog"` + `aria-modal="true"` on its own
 * wrapper unconditionally, and answers `Esc` via the standard `onRequestClose`
 * prop. Reusing this is also reusing what `app/expense/[id].tsx`'s own
 * move-account picker already builds on, so this isn't a new pattern either.
 *
 * The one thing `Modal` does NOT give for free is a click-outside-closes
 * scrim, built here as a plain, deliberately un-tabbable `<div>` rather than
 * an RN `Pressable` — a `Pressable` always emits a `tabIndex` attribute (`0`,
 * or `-1` if disabled), and ANY tabindex attribute — including a negative one
 * — makes an element a valid target for `.focus()`, which is all the focus
 * trap's `focusFirstDescendant` walk checks for. A `Pressable` scrim would
 * therefore be the very FIRST focusable descendant in the dialog and would
 * steal the initial focus that should land on the header's Edit/Close button.
 * A bare `<div>` with no tabindex at all is genuinely unfocusable, so the walk
 * correctly skips over it and recurses into the real content. This mirrors
 * `TransactionTable.tsx`'s own precedent for reaching past RN's cross-platform
 * primitives on this web-only surface (`SortButton`'s raw `<button>`) for the
 * same reason: a real DOM semantic that RN's prop types don't model.
 */
export function ExpenseDialog({
  row,
  onClose,
  canEdit: canEditAccount,
  isTripAccount = false,
  tripMembers = [],
  initialEditing = false,
  onMove,
}: ExpenseDialogProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const [isEditing, setIsEditing] = useState(initialEditing);
  const [hasReceipt, setHasReceipt] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // While editing, the documents card appears only when asked for (or when a file is dropped).
  const [showDocuments, setShowDocuments] = useState(false);
  const stopEditing = () => {
    setIsEditing(false);
    setShowDocuments(false);
  };
  const [showShare, setShowShare] = useState(false);
  const [showConvert, setShowConvert] = useState(false);
  const accounts = useAccountStore((s) => s.accounts);
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const expenseRef = useRef<ExpenseDetailsCardHandle>(null);
  const incomeRef = useRef<IncomeDetailsCardHandle>(null);

  const isIncome = row.kind === 'income';
  const viewerId = useAuthStore((s) => s.user?.id);
  // Somebody else's private expense is read-only and its amount is masked.
  const hidden = row.kind === 'expense' && isHiddenExpense(row.expense, viewerId);
  const canEdit = canEditAccount && !hidden;
  const description = isIncome ? row.income.description : row.expense.description;
  const title = hidden ? t('privateExpense.title') : description || t(isIncome ? 'nav.income' : 'dashboard.expense');

  // A file dropped anywhere on the open dialog goes to the documents card. The ref is null
  // until that card is on screen (documents still loading, or unreachable offline).
  const documentsRef = useRef<DocumentsHandle>(null);
  const fileDrop = useFileDrop({
    onFiles: (files) => {
      if (documentsRef.current) {
        setShowDocuments(true);
        void documentsRef.current.addFiles(files);
      }
      else showAlert(t('common.error'), t('fileDrop.notReady'));
    },
    // Only the member who added an income may attach to it.
    blocked: !canEdit || (row.kind === 'income' && row.income.userId !== viewerId),
  });

  /**
   * `ExpenseDetailsCardHandle`/`IncomeDetailsCardHandle` expose only
   * `triggerSave()` — neither card reports whether any field was actually
   * touched, only this dialog's own `isEditing` toggle is observable from
   * here. So "closing while editing asks before discarding" can only mean
   * "the outer Edit toggle is currently on", not "something was changed" —
   * a coarser signal than a real dirty flag, but an honest one given what
   * the cards actually expose. Inventing a dirty flag neither handle carries
   * was rejected; asking every time the toggle is on, even untouched, is the
   * closest true reading of the requirement.
   */
  const requestClose = () => {
    if (isEditing) {
      showAlert(
        t('expensesDesktop.discardChangesTitle'),
        t('expensesDesktop.discardChangesMessage'),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('expensesDesktop.discardChangesConfirm'), style: 'destructive', onPress: onClose },
        ],
      );
      return;
    }
    onClose();
  };

  /**
   * Fire-and-forget, exactly like `app/expense/[id].tsx`'s own Save button
   * (`onPress={() => detailsCardRef.current?.triggerSave()}`) — it never
   * awaits the handle either, relying entirely on the card's own `onSaved()`
   * callback (called as the LAST step inside `triggerSave`, after any async
   * work settles) to flip `isEditing` back off. A call site that doesn't
   * await treats a returned `Promise<void>` (expense) and a returned `void`
   * (income) identically, so this one call covers both cards without
   * branching on which handle is async — matching mobile's behaviour rather
   * than adding a loading/disabled state mobile itself doesn't have.
   */
  const handleSave = () => {
    if (isIncome) incomeRef.current?.triggerSave();
    else expenseRef.current?.triggerSave();
  };

  const convertTarget = row.kind === 'income'
    ? ({ kind: 'income', row: row.income } as const)
    : ({ kind: 'expense', row: row.expense } as const);
  const canConvert =
    canEdit && !isEditing && convertTargets(accounts, currentAccountId).length > 0 &&
    canConvertToTransfer(convertTarget, viewerId);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={requestClose} aria-labelledby={TITLE_ID}>
      {/* Deliberately a raw <div>, not a themed RN View/Pressable — see the
          file-level comment for why it must carry no tabindex at all. */}
      <div
        ref={fileDrop.dropRef}
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget) requestClose();
        }}
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colors.overlay,
          padding: 24,
        }}
      >
        {!isIncome && (
          <ShareTransactionSheet visible={showShare} expense={row.expense} onClose={() => setShowShare(false)} />
        )}
        <View style={styles.panel}>
          {fileDrop.dragOver && <FileDropOverlay title={t('fileDrop.dialogTitle')} />}
          <View style={styles.header}>
            <Text nativeID={TITLE_ID} style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <View style={styles.headerActions}>
              {canEdit && !isEditing && (
                <Pressable
                  onPress={() => setIsEditing(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t('common.edit')}
                  style={styles.iconButton}
                >
                  <Ionicons name="pencil" size={18} color={theme.colors.primary} />
                </Pressable>
              )}
              {!isIncome && !isEditing && !hidden && !row.expense.encryptedPayload && (
                <Pressable
                  onPress={() => setShowShare(true)}
                  accessibilityRole="button"
                  accessibilityLabel={t('shareTx.title')}
                  style={styles.iconButton}
                >
                  <Ionicons name="share-outline" size={18} color={theme.colors.primary} />
                </Pressable>
              )}
              {canEdit && !isEditing && onMove && (isIncome || canMoveExpenseRow(row.expense)) && (
                <Pressable
                  onPress={onMove}
                  accessibilityRole="button"
                  accessibilityLabel={t('expenseDetail.moveTitle')}
                  style={styles.iconButton}
                >
                  <Ionicons name="swap-horizontal" size={18} color={theme.colors.primary} />
                </Pressable>
              )}
              <Pressable
                onPress={requestClose}
                accessibilityRole="button"
                accessibilityLabel={t('expensesDesktop.dialogClose')}
                style={styles.iconButton}
              >
                <Ionicons name="close" size={20} color={theme.colors.textSecondary} />
              </Pressable>
            </View>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
            {isIncome ? (
              <>
                <IncomeDetailsCard
                  ref={incomeRef}
                  income={row.income}
                  isEditing={isEditing}
                  onSaved={() => setIsEditing(false)}
                  onNavigateAway={onClose}
                  onRemoved={onClose}
                />
                {/* Same card as `app/income/[id].tsx`. */}
                <IncomeDocumentsSection ref={documentsRef} income={row.income} canEdit={canEdit} />
              </>
            ) : (
              <>
                {/* The amount is NOT part of `ExpenseDetailsCard` — the card
                    renders it only as an edit FIELD. On mobile the read-only
                    amount is drawn by `app/expense/[id].tsx:188-200`, outside
                    the card, so hosting the card alone opened an expense with
                    no amount at all. The lines under it are the shared
                    `ExpenseAmountNotes`, never a copy. (`IncomeDetailsCard` owns its own
                    amount, which is why only this branch needs it — do not
                    "fix" that asymmetry by moving either one.) */}
                {!isEditing && <View style={styles.amountCard}>
                  <Text style={styles.amountText}>
                    {hidden ? HIDDEN_AMOUNT : formatCurrency(row.expense.amount, row.expense.currencyCode)}
                  </Text>
                  <ExpenseAmountNotes expense={row.expense} textStyle={styles.amountNote} />
                </View>}
                {!isEditing && <RecurringSeriesBanner expense={row.expense} canEdit={canEdit} />}
                {!isEditing && <PrivateExpenseSection expense={row.expense} canEdit={canEdit} />}
                <ExpenseDetailsCard
                  ref={expenseRef}
                  expense={row.expense}
                  isEditing={isEditing}
                  onSaved={stopEditing}
                  onSavingChange={setIsSaving}
                  onAddDocument={showDocuments ? undefined : () => setShowDocuments(true)}
                  isTripAccount={isTripAccount}
                  tripMembers={tripMembers}
                  onNavigateAway={onClose}
                  onRemoved={onClose}
                  hasReceipt={hasReceipt}
                />

                {/* Mirrors `app/expense/[id].tsx` exactly — same
                    sections, same conditions, same order. Decision 4 replaced
                    navigating to that screen with this dialog, so anything it
                    shows and this dialog didn't would be unreachable from
                    desktop entirely; there is no "open full detail" path left
                    to fall back to. `row.expense.id` is the same LOCAL id
                    `[id].tsx` passes as its route param — these sections
                    already key off that, never the server id. Receipt Items
                    render for OCR expenses OR when a receipt is attached
                    (reported via `ReceiptSection`'s `onReceiptLoaded`), so the
                    desktop dialog also gains the "Extract items" flow that
                    appears in the mobile receipt card. */}
                {(row.expense.source === 'ocr' || hasReceipt) && (
                  <ExpenseItemsSection expenseId={row.expense.id} currencyCode={row.expense.currencyCode} />
                )}
                {/* While editing, a receipt stays only as something to check against. */}
                <View style={isEditing && !hasReceipt ? styles.hidden : undefined}>
                  <ReceiptSection
                    expenseId={row.expense.id}
                    canEdit={canEdit}
                    onReceiptLoaded={setHasReceipt}
                  />
                </View>
                {/* Invoice PDFs / warranty photos (ABA-942) — same order as `[id].tsx`. Hidden, not
                    unmounted: a file dropped on the dialog still goes through its ref. */}
                <View style={isEditing && !showDocuments ? styles.hidden : undefined}>
                  <ExpenseDocumentsSection
                    ref={documentsRef}
                    expenseId={row.expense.id}
                    canEdit={canEdit}
                    encrypted={!!row.expense.encryptedPayload}
                  />
                </View>
                {/* The edit form carries these itself; remounting re-reads what it saved. */}
                {!isEditing && (
                  <>
                    <LocationSection expense={row.expense} canEdit={canEdit} />
                    <FuelSection expense={row.expense} canEdit={canEdit} />
                    <UtilityReadingSection expense={row.expense} canEdit={canEdit} />
                    <PetSection expense={row.expense} canEdit={canEdit} />
                  </>
                )}
              </>
            )}
            {canConvert && (
              <Button
                label={t('convertTransfer.action')}
                variant="secondary"
                icon="git-compare-outline"
                onPress={() => setShowConvert(true)}
              />
            )}
            {showConvert && (
              <ConvertToTransferDialog
                target={convertTarget}
                onClose={() => setShowConvert(false)}
                onConverted={onClose}
              />
            )}
            {/* Comment thread (ABA-917): the same list and composer as the phone
                screen, inline. Renders nothing on a personal/encrypted account. */}
            {(isIncome || !isEditing) && (
              <TransactionCommentThreadSection
                entityType={isIncome ? 'income' : 'expense'}
                item={isIncome ? row.income : row.expense}
              />
            )}
          </ScrollView>

          {isEditing && (
            <View style={styles.footer}>
              <Pressable
                style={[styles.cancelButton, isSaving && styles.buttonDisabled]}
                onPress={stopEditing}
                disabled={isSaving}
                accessibilityRole="button"
              >
                <Text style={styles.cancelButtonText}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable
                style={[styles.saveButton, isSaving && styles.buttonDisabled]}
                onPress={handleSave}
                disabled={isSaving}
                accessibilityRole="button"
              >
                <Ionicons name="checkmark" size={18} color={theme.colors.textInverse} />
                <Text style={styles.saveButtonText}>{t('common.save')}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </div>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  hidden: { display: 'none' as const },
  buttonDisabled: { opacity: 0.6 },
  amountCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    alignItems: 'center' as const,
    marginBottom: theme.spacing[4],
  },
  amountText: {
    ...theme.textStyles.h2,
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums' as const],
  },
  amountNote: {
    ...theme.textStyles.caption,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[1],
  },
  panel: {
    width: '90%' as const,
    maxWidth: 680,
    maxHeight: '85%' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    overflow: 'hidden' as const,
    ...theme.shadows.xl,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  title: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    flex: 1,
    marginRight: theme.spacing[2],
  },
  headerActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  iconButton: {
    padding: theme.spacing[1.5],
    borderRadius: theme.borderRadius.md,
  },
  body: {
    flexShrink: 1,
  },
  bodyContent: {
    padding: theme.spacing[4],
  },
  footer: {
    flexDirection: 'row' as const,
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  cancelButton: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  cancelButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.textSecondary,
  },
  saveButton: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[2],
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
  },
  saveButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.textInverse,
  },
});
