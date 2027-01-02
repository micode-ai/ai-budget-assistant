import { HIDDEN_AMOUNT, isHiddenExpense } from '@/features/expenses/privateExpense';
import { PrivateExpenseSection } from '@/components/expenses/detail/PrivateExpenseSection';
import { useAuthStore } from '@/stores/authStore';
import { useState, useEffect, useRef } from 'react';
import { ExpenseAmountNotes } from '@/components/expenses/detail/ExpenseAmountNotes';
import { View, Text, TouchableOpacity, Modal, Pressable, ScrollView } from 'react-native';
import { showAlert } from '@/utils/alert';
import { RecurringSeriesBanner } from '@/components/expenses/detail/RecurringSeriesBanner';
import { Button } from '@/components/shared/Button';
import { KeyboardAwareScreen } from '@/components/KeyboardAwareScreen';
import { ConvertToTransferDialog } from '@/components/shared/ConvertToTransferDialog';
import { canConvertToTransfer, convertTargets } from '@/features/convertTransfer/convertToTransfer';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useHomeEquivalent } from '@/hooks/useHomeEquivalent';
import { haptics } from '@/utils/haptics';
import { useExpenseStore } from '@/stores/expenseStore';
import { LoadGate } from '@/components/shared/LoadGate';
import { useTransactionsStatus } from '@/features/loading/useTransactionsStatus';
import { offerReopenInstallment } from '@/features/installments/offerReopenInstallment';
import { getTagsForExpense } from '@/db/tagRepository';
import { buildRepeatExpenseData, canRepeatExpense } from '@/features/expenses/repeatExpense';
import { useAccountStore } from '@/stores/accountStore';
import { useProjectStore } from '@/stores/projectStore';
import { useCategoryStore } from '@/stores/categoryStore';
import { usePurchaseRequestStore } from '@/stores/purchaseRequestStore';
import { formatCurrency } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import {
  ExpenseDetailsCard,
  type ExpenseDetailsCardHandle,
} from '@/components/expenses/detail/ExpenseDetailsCard';
import { ExpenseItemsSection } from '@/components/expenses/detail/ExpenseItemsSection';
import { ExpenseDocumentsSection } from '@/components/expenses/detail/ExpenseDocumentsSection';
import { ReceiptSection } from '@/components/expenses/detail/ReceiptSection';
import { LocationSection } from '@/components/expenses/detail/LocationSection';
import { FuelSection } from '@/components/expenses/detail/FuelSection';
import { UtilityReadingSection } from '@/components/utilities/UtilityReadingSection';
import { PetSection } from '@/components/expenses/detail/PetSection';
import { canMoveExpenseRow, isMirrorOwnedRow } from '@/features/groups/groupBudgetMirror';
import { fontFamilies } from '@/theme/typography';
import { TransactionCommentsRow } from '@/components/transactionComments/TransactionCommentsRow';
import { ShareTransactionSheet } from '@/components/expenses/detail/ShareTransactionSheet';
import { moveErrorMessageKey } from '@/features/expenses/moveTargets';

export default function ExpenseDetailScreen() {
  const { t } = useTranslation();
  const homeEquivalent = useHomeEquivalent();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const canEditAccount = useAccountStore((s) => s.canEdit());
  const viewerId = useAuthStore((s) => s.user?.id);
  const currentAccount = useAccountStore((s) => s.currentAccount());
  const accountMembersMap = useAccountStore((s) => s.members);
  const loadMembers = useAccountStore((s) => s.loadMembers);
  const accounts = useAccountStore((s) => s.accounts);
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const { id, edit, openComments } = useLocalSearchParams<{ id: string; edit?: string; openComments?: string }>();
  const { expenses, addExpense, deleteExpense, updateExpense, moveExpense } = useExpenseStore();
  const transactions = useTransactionsStatus();
  const { loadProjects } = useProjectStore();
  const { loadCategories, isInitialized: categoriesInitialized } = useCategoryStore();
  // Match local id, the server PK (`serverId`), or the clientId — anomaly-alert
  // deep-links carry the server expense id, which on a device equals `serverId`
  // (the local row id is the clientId).
  const expense = expenses.find(
    (e) => e.id === id || e.serverId === id || e.clientId === id || e.localId === id,
  );

  const { requests, markAsPurchased, loadRequests } = usePurchaseRequestStore();
  const linkedPR = expense?.isPlanned
    ? requests.find(
        (r) => r.plannedExpenseId === expense.serverId || r.plannedExpenseId === expense.id,
      )
    : null;

  // Somebody else's private expense is read-only and its amount is masked.
  const hidden = !!expense && isHiddenExpense(expense, viewerId);
  const canEdit = canEditAccount && !hidden;
  const [isEditing, setIsEditing] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showMovePicker, setShowMovePicker] = useState(false);
  const [isMoving, setIsMoving] = useState(false);
  const [showConvert, setShowConvert] = useState(false);
  const [hasReceipt, setHasReceipt] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // While editing, the documents card appears only when asked for from the form's "Add" row.
  const [showDocuments, setShowDocuments] = useState(false);
  const stopEditing = () => {
    setIsEditing(false);
    setShowDocuments(false);
  };
  const detailsCardRef = useRef<ExpenseDetailsCardHandle>(null);

  // Accounts the caller can move this expense into (non-viewer, not the current one).
  const moveTargets = accounts.filter((a) => a.id !== currentAccountId && a.myRole !== 'viewer');

  useEffect(() => {
    if (edit === 'true') setIsEditing(true);
  }, [edit]);

  useEffect(() => {
    if (!categoriesInitialized) loadCategories();
    loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (expense?.isPlanned && requests.length === 0) loadRequests('APPROVED');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expense?.isPlanned]);

  // Trip Expense Splitting (Group Trip Wallet): only relevant for `trip`
  // accounts — a complete no-op (no member fetch, no extra props) for every
  // other account type.
  const isTripAccount = currentAccount?.type === 'trip';
  const tripMembers = isTripAccount && currentAccount
    ? (accountMembersMap[currentAccount.id] || []).map((m) => ({
        userId: m.userId,
        name: m.user?.name || m.user?.email || m.userId,
      }))
    : [];

  useEffect(() => {
    if (isTripAccount && currentAccount) {
      loadMembers(currentAccount.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAccount?.id, isTripAccount]);

  if (!expense && transactions.status !== 'ready') {
    return (
      <SafeAreaView style={styles.container}>
        <LoadGate failed={transactions.status === 'failed'} onRetry={transactions.retry} />
      </SafeAreaView>
    );
  }

  if (!expense) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <Ionicons name="alert-circle-outline" size={64} color={theme.colors.textDisabled} />
          <Text style={styles.notFoundText}>{t('expenseDetail.notFound')}</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>{t('common.back')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const handleCopy = () => {
    router.push({
      pathname: '/expense/new',
      params: {
        amount: expense.amount.toString(),
        description: expense.description || '',
        categoryId: expense.categoryId || '',
        currencyCode: expense.currencyCode,
        merchant: expense.merchant || '',
      },
    });
  };

  const handleRepeat = async () => {
    try {
      const tags = await getTagsForExpense(expense.id);
      const created = await addExpense(
        buildRepeatExpenseData(expense, tags.map((tg) => tg.id)) as Parameters<typeof addExpense>[0],
      );
      router.replace({ pathname: '/expense/[id]', params: { id: created.id, edit: 'true' } });
    } catch {
      showAlert(t('common.error'), t('errors.saveFailed'));
    }
  };

  const handleDelete = () => {
    showAlert(t('expenseDetail.deleteTitle'), t('expenseDetail.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          deleteExpense(expense.id);
          haptics.warning();
          router.back();
          void offerReopenInstallment(expense.id);
        },
      },
    ]);
  };

  const handleMove = async (targetAccountId: string, targetName: string) => {
    setShowMovePicker(false);
    setIsMoving(true);
    try {
      await moveExpense(expense.id, targetAccountId);
      setIsMoving(false);
      showAlert(t('expenseDetail.moveSuccessTitle'), t('expenseDetail.moveSuccess', { account: targetName }));
      router.back();
    } catch (e) {
      setIsMoving(false);
      showAlert(t('common.error'), t(moveErrorMessageKey(e), { account: targetName }));
    }
  };

  const sourceLabel: Record<string, string> = {
    manual: t('expenseDetail.sourceManual'),
    voice: t('expenseDetail.sourceVoice'),
    ocr: t('expenseDetail.sourceOcr'),
    import: t('expenseDetail.sourceImport'),
    notification: t('expenseDetail.sourceNotification'),
    group: t('groupBudget.sourceGroup'),
  };

  const sourceIcon: Record<string, string> = {
    manual: 'create-outline',
    voice: 'mic-outline',
    ocr: 'camera-outline',
    import: 'download-outline',
    notification: 'notifications-outline',
    group: 'people-outline',
  };

  // ABA-661: the server refuses to move a group share row or a payment linked to a group leg
  // (400 EXPENSE_LINKED), and splitting a share among friends would split a split.
  const movable = canMoveExpenseRow(expense);
  const mirrorOwned = isMirrorOwnedRow(expense);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAwareScreen contentContainerStyle={styles.scrollContent}>
        {/* Amount Card (the edit form has its own amount row) */}
        {!isEditing && <View style={styles.amountCard}>
          <Text style={styles.amountText}>
            {hidden ? HIDDEN_AMOUNT : formatCurrency(expense.amount, expense.currencyCode)}
          </Text>
          {!hidden && homeEquivalent(expense.amount, expense.currencyCode) ? (
            <Text style={styles.discountText}>
              {homeEquivalent(expense.amount, expense.currencyCode)} · {t('expenseDetail.homeEquivalentNote')}
            </Text>
          ) : null}
          <ExpenseAmountNotes expense={expense} textStyle={styles.discountText} />
          <View style={styles.sourceBadge}>
            <Ionicons
              name={(sourceIcon[expense.source] || 'help-circle-outline') as any}
              size={14}
              color={theme.colors.textSecondary}
            />
            <Text style={styles.sourceText}>{sourceLabel[expense.source] || expense.source}</Text>
          </View>
        </View>}

        {/* Debt Repayment Banner */}
        {expense.isDebtRepayment && (
          <View style={styles.debtRepaymentBanner}>
            <Ionicons name="return-down-back" size={16} color={theme.colors.warning} />
            <Text style={styles.debtRepaymentText}>{t('debt.isDebtRepayment')}</Text>
          </View>
        )}

        {/* Recurring Series Banner */}
        {!isEditing && <RecurringSeriesBanner expense={expense} canEdit={canEdit} />}
        {!isEditing && <PrivateExpenseSection expense={expense} canEdit={canEdit} />}

        {/* Planned Purchase Banner */}
        {expense.isPlanned ? (
          <TouchableOpacity
            style={[
              styles.plannedBanner,
              { backgroundColor: theme.colors.primary + '18', borderColor: theme.colors.primary },
            ]}
            onPress={() => {
              if (!linkedPR) return;
              showAlert(
                t('purchaseRequests.markAsPurchased'),
                '',
                [
                  { text: t('common.cancel'), style: 'cancel' },
                  {
                    text: t('purchaseRequests.markAsPurchased'),
                    style: 'default',
                    onPress: async () => {
                      updateExpense(expense.id, { isPlanned: false }); // optimistic — hide banner immediately
                      try {
                        await markAsPurchased(linkedPR.id);
                      } catch {
                        updateExpense(expense.id, { isPlanned: true }); // rollback on failure
                        showAlert(t('common.error'), t('errors.saveFailed'));
                      }
                    },
                  },
                ],
              );
            }}
            activeOpacity={linkedPR ? 0.7 : 1}
          >
            <Ionicons name="cart-outline" size={18} color={theme.colors.primary} />
            <Text style={[styles.plannedBannerText, { color: theme.colors.primary }]}>
              {t('purchaseRequests.plannedBanner')}
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Details Card (owns edit form state + splits + tags) */}
        <ExpenseDetailsCard
          ref={detailsCardRef}
          expense={expense}
          isEditing={isEditing}
          onSaved={stopEditing}
          onSavingChange={setIsSaving}
          onAddDocument={showDocuments ? undefined : () => setShowDocuments(true)}
          isTripAccount={isTripAccount}
          tripMembers={tripMembers}
          onRemoved={() => router.back()}
          hasReceipt={hasReceipt}
        />

        {/* Comment thread (shared/trip accounts that are not encrypted, ABA-917) */}
        {!hidden && !isEditing && <TransactionCommentsRow entityType="expense" item={expense} autoOpen={openComments === '1'} />}

        {/* Receipt Items — OCR expenses carry them from the scan; any expense
            can gain them by attaching a receipt and running "Extract items". */}
        {(expense.source === 'ocr' || hasReceipt) && (
          <ExpenseItemsSection expenseId={id!} currencyCode={expense.currencyCode} />
        )}

        {/* Receipt Image. While editing it stays only as something to check against. */}
        <View style={isEditing && !hasReceipt ? styles.hidden : undefined}>
          <ReceiptSection expenseId={id!} canEdit={canEdit} onReceiptLoaded={setHasReceipt} />
        </View>

        {/* Invoice PDFs / warranty photos */}
        <View style={isEditing && !showDocuments ? styles.hidden : undefined}>
          <ExpenseDocumentsSection expenseId={id!} canEdit={canEdit} encrypted={!!expense.encryptedPayload} />
        </View>

        {/* Location, car, utility reading, pet: the edit form carries these itself. They are
            unmounted while editing, so they re-read what the form saved when they come back. */}
        {!isEditing && (
          <>
            <LocationSection expense={expense} canEdit={canEdit} />
            <FuelSection expense={expense} canEdit={canEdit} />
            <UtilityReadingSection expense={expense} canEdit={canEdit} />
            <PetSection expense={expense} canEdit={canEdit} />
          </>
        )}

        {/* "This was a transfer" */}
        {!isEditing && canEdit && convertTargets(accounts, currentAccountId).length > 0 &&
          canConvertToTransfer({ kind: 'expense', row: expense }, viewerId) && (
            <Button
              label={t('convertTransfer.action')}
              variant="secondary"
              icon="git-compare-outline"
              onPress={() => setShowConvert(true)}
              style={styles.convertButton}
            />
          )}

        {/* Actions */}
        {!isEditing && <View style={styles.actionsContainer}>
            <View style={styles.editActions}>
              {canEdit && (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.edit')} style={styles.iconButton} onPress={() => setIsEditing(true)}>
                  <Ionicons name="pencil" size={22} color={theme.colors.primary} />
                </TouchableOpacity>
              )}
              {canEdit && canRepeatExpense(expense) && (
                <TouchableOpacity
                  style={[styles.iconButton, styles.iconButtonSecondary]}
                  onPress={handleRepeat}
                  accessibilityLabel={t('expenseDetail.repeat')}
                >
                  <Ionicons name="repeat" size={22} color={theme.colors.primary} />
                </TouchableOpacity>
              )}
              {!hidden && !expense.encryptedPayload && (
                <TouchableOpacity
                  style={[styles.iconButton, styles.iconButtonSecondary]}
                  onPress={() => setShowShare(true)}
                  accessibilityLabel={t('shareTx.title')}
                >
                  <Ionicons name="share-outline" size={22} color={theme.colors.primary} />
                </TouchableOpacity>
              )}
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.duplicate')} style={[styles.iconButton, styles.iconButtonSecondary]} onPress={handleCopy}>
                <Ionicons name="copy-outline" size={22} color={theme.colors.secondary} />
              </TouchableOpacity>
              {canEdit && movable && moveTargets.length > 0 && (
                <TouchableOpacity
                  accessibilityRole="button" accessibilityLabel={t('a11y.moveToAccount')}
                  style={styles.iconButton}
                  onPress={() => setShowMovePicker(true)}
                  disabled={isMoving}
                >
                  <Ionicons name="swap-horizontal" size={22} color={theme.colors.primary} />
                </TouchableOpacity>
              )}
              {/* Splitting a split-generated receivable would ask a friend to pay
                  their share of their own share. `canEdit` already covers both the
                  viewer role and an archived trip. An end-to-end-encrypted account
                  is NOT excluded here on purpose: the server rejects it, and the
                  split screen says why with `receiptSplit.encrypted`, which teaches
                  more than a button that silently does not exist. */}
              {canEdit && !expense.isSplitReceivable && !mirrorOwned && (
                <TouchableOpacity
                  accessibilityRole="button" accessibilityLabel={t('a11y.split')}
                  style={styles.iconButton}
                  onPress={() =>
                    router.push({
                      pathname: '/expense/split',
                      // The server resolves this by server PK or clientId, so a
                      // device-created row's local id works unchanged.
                      params: { expenseId: expense.id },
                    })
                  }
                >
                  <Ionicons name="people-outline" size={22} color={theme.colors.primary} />
                </TouchableOpacity>
              )}
              {canEdit && (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.delete')} style={[styles.iconButton, styles.iconButtonDanger]} onPress={handleDelete}>
                  <Ionicons name="trash" size={22} color={theme.colors.danger} />
                </TouchableOpacity>
              )}
            </View>
        </View>}
      </KeyboardAwareScreen>

      {isEditing && (
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.cancelEditButton, isSaving && styles.buttonDisabled]}
            onPress={stopEditing}
            disabled={isSaving}
            accessibilityRole="button"
          >
            <Text style={styles.cancelEditText}>{t('common.cancel')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.saveEditButton, isSaving && styles.buttonDisabled]}
            onPress={() => detailsCardRef.current?.triggerSave()}
            disabled={isSaving}
            accessibilityRole="button"
          >
            <Ionicons name="checkmark" size={20} color={theme.colors.textInverse} />
            <Text style={styles.saveEditText}>{t('common.save')}</Text>
          </TouchableOpacity>
        </View>
      )}

      <ShareTransactionSheet visible={showShare} expense={expense} onClose={() => setShowShare(false)} />

      {showConvert && (
        <ConvertToTransferDialog
          target={{ kind: 'expense', row: expense }}
          onClose={() => setShowConvert(false)}
          onConverted={() => router.back()}
        />
      )}

      {/* Move-to-account picker */}
      <Modal
        visible={showMovePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMovePicker(false)}
      >
        <Pressable style={styles.moveOverlay} onPress={() => setShowMovePicker(false)}>
          <Pressable style={styles.moveSheet}>
            <View style={styles.moveHandle} />
            <Text style={styles.moveTitle}>{t('expenseDetail.moveTitle')}</Text>
            <Text style={styles.moveSubtitle}>{t('expenseDetail.moveSubtitle')}</Text>
            <ScrollView style={styles.moveList}>
              {moveTargets.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={styles.moveRow}
                  onPress={() => handleMove(a.id, a.name)}
                >
                  <Ionicons name="wallet-outline" size={20} color={theme.colors.primary} />
                  <Text style={styles.moveRowText}>{a.name}</Text>
                  <Ionicons name="chevron-forward" size={18} color={theme.colors.textDisabled} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    padding: theme.spacing[6],
  },
  notFoundText: {
    fontFamily: fontFamilies.regular,
    fontSize: 18,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[4],
  },
  backButton: {
    marginTop: theme.spacing[4],
    paddingHorizontal: theme.spacing[6],
    paddingVertical: theme.spacing[3],
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
  },
  backButtonText: {
    color: theme.colors.textInverse,
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
  },
  scrollContent: {
    padding: theme.spacing[4],
  },
  amountCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[6],
    alignItems: 'center' as const,
    marginBottom: theme.spacing[4],
    ...theme.shadows.md,
  },
  amountText: {
    fontSize: 36,
    fontFamily: fontFamilies.bold,
    color: theme.colors.danger,
  },
  discountText: {
    fontSize: 16,
    color: theme.colors.success,
    fontFamily: fontFamilies.medium,
    marginTop: theme.spacing[2],
  },
  sourceBadge: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    marginTop: theme.spacing[3],
    backgroundColor: theme.colors.surfaceSecondary,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1.5],
    borderRadius: theme.borderRadius.lg,
  },
  sourceText: {
    fontFamily: fontFamilies.regular,
    fontSize: 13,
    color: theme.colors.textSecondary,
  },
  convertButton: {
    marginBottom: theme.spacing[3],
  },
  hidden: { display: 'none' as const },
  footer: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.divider,
  },
  buttonDisabled: { opacity: 0.6 },
  actionsContainer: {
    marginTop: theme.spacing[2],
  },
  editActions: {
    flexDirection: 'row' as const,
    gap: theme.spacing[2],
  },
  // Fixed height: up to seven icon buttons share the row, so padding made them taller than wide.
  iconButton: {
    flex: 1,
    height: 44,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1.5,
    borderColor: theme.colors.primary,
  },
  iconButtonSecondary: {
    borderColor: theme.colors.secondary,
  },
  iconButtonDanger: {
    borderColor: theme.colors.danger,
  },
  moveOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end' as const,
  },
  moveSheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius.xl,
    borderTopRightRadius: theme.borderRadius.xl,
    paddingTop: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    paddingBottom: theme.spacing[6],
    maxHeight: '70%' as const,
  },
  moveHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.borderLight,
    alignSelf: 'center' as const,
    marginBottom: theme.spacing[4],
  },
  moveTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
  },
  moveSubtitle: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[1],
    marginBottom: theme.spacing[3],
  },
  moveList: {
    flexGrow: 0,
  },
  moveRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  moveRowText: {
    ...theme.textStyles.bodyLargeMedium,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  cancelEditButton: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 2,
    borderColor: theme.colors.textDisabled,
  },
  cancelEditText: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textSecondary,
  },
  saveEditButton: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
    gap: theme.spacing[2],
  },
  saveEditText: {
    fontSize: 16,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textInverse,
  },
  debtRepaymentBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.warningLight || theme.colors.surfaceSecondary,
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    marginTop: theme.spacing[3],
  },
  debtRepaymentText: {
    fontSize: 14,
    fontFamily: fontFamilies.medium,
    color: theme.colors.warning,
  },
  plannedBanner: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginHorizontal: 16,
    marginTop: 8,
  },
  plannedBannerText: {
    fontSize: 14,
    fontFamily: fontFamilies.semiBold,
  },
});
