import { View, Text, ScrollView, TouchableOpacity, RefreshControl } from 'react-native';
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useWalletStore } from '@/stores/walletStore';
import { useAccountStore } from '@/stores/accountStore';
import { useExchangeRateStore, convertAmount } from '@/stores/exchangeRateStore';
import { useAuthStore } from '@/stores/authStore';
import { formatCurrency, SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import { useTranslation } from 'react-i18next';
import { LoadGate } from '@/components/shared/LoadGate';
import { useListLoad } from '@/features/loading/useListLoad';
import { useTheme, useStyles, type Theme } from '@/theme';
import { getIntlLocale } from '@/i18n';
import { WalletBalanceCard } from '@/components/wallet/WalletBalanceCard';
import { CorrectBalanceSheet } from '@/components/wallet/CorrectBalanceSheet';
import { CardCycleSection } from '@/components/wallet/CardCycleSection';
import { ContextHint } from '@/components/shared/ContextHint';
import { MirrorTransferSheet } from '@/components/contextHints/MirrorTransferSheet';
import { useMirrorTransferHint } from '@/features/contextHints/useMirrorTransferHint';
import { useWalletHint } from '@/features/contextHints/useWalletHint';
import { pickScreenSlot, WALLET_SLOT_ORDER } from '@/features/contextHints/pickScreenSlot';
import { useExchangeRateWatchStore } from '@/stores/exchangeRateWatchStore';
import { openMirrorTransferFormFromWallet } from '@/features/contextHints/openMirrorTransferForm';

export default function WalletScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const { t } = useTranslation();
  const { walletSummary, walletBalances, exchanges, transfers, loadWallet } = useWalletStore();
  const status = useListLoad('wallet', loadWallet);
  const canEdit = useAccountStore((s) => s.canEdit());
  const accounts = useAccountStore((s) => s.accounts);
  const { rates } = useExchangeRateStore();
  const userCurrency = useAuthStore((s) => s.user?.currencyCode || 'USD');
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const [displayCurrency, setDisplayCurrency] = useState(userCurrency);
  const [correcting, setCorrecting] = useState<{ currencyCode: string; currentBalance: number } | null>(null);
  // H8 (slot `walletTop`): an expense here and an income in another of the user's accounts (or the
  // reverse) that look like money moved between them. This screen serves phone and desktop web.
  const mirror = useMirrorTransferHint({ slot: 'walletTop', openTransferForm: openMirrorTransferFormFromWallet });
  // H10 (slot `walletCurrencies`, under the currency cards): two or more currencies and no rate
  // watch. One hint per screen: H8 ranks above it (`WALLET_SLOT_ORDER`).
  const rateProbe = useWalletHint();
  const walletSlot = pickScreenSlot(WALLET_SLOT_ORDER, {
    walletTop: mirror.view !== null,
    walletCurrencies: rateProbe.visible,
  });
  const rateHint = walletSlot === 'walletCurrencies' ? rateProbe.view : null;

  const handleEditBalance = (currencyCode: string) => {
    const balance = walletBalances.find((b) => b.currencyCode === currencyCode && !b.isDeleted);
    if (!balance) return;
    router.push({ pathname: '/wallet/set-balance', params: { editId: balance.id } });
  };

  const hasMultipleCurrencies = walletSummary.length > 1;
  const hasRates = Object.keys(rates).length > 0;
  const totalInDisplayCurrency = useMemo(
    () =>
      walletSummary.reduce(
        (sum, s) => sum + convertAmount(s.currentBalance, s.currencyCode, displayCurrency, rates),
        0,
      ),
    [walletSummary, displayCurrency, rates],
  );
  const showTotalCard =
    hasRates &&
    walletSummary.length > 0 &&
    (hasMultipleCurrencies || displayCurrency !== walletSummary[0]?.currencyCode);

  useEffect(() => {
    loadWallet();
    useExchangeRateStore.getState().loadRates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // H10 needs the user's rate watches. Loaded once per mount, and only when the wallet holds two or
  // more currencies — a one-currency wallet never shows the hint, so it costs no request.
  const watchesRequested = useRef(false);
  const multiCurrency = walletSummary.length >= 2;
  useEffect(() => {
    if (!multiCurrency || watchesRequested.current) return;
    watchesRequested.current = true;
    void useExchangeRateWatchStore.getState().loadWatches();
  }, [multiCurrency]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadWallet();
    } finally {
      setRefreshing(false);
    }
  }, [loadWallet]);

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Text style={styles.title}>{t('wallet.title')}</Text>

        {walletSlot === 'walletTop' && mirror.view && (
          <View style={styles.hint}>
            <ContextHint
              text={mirror.view.text}
              actionLabel={mirror.view.actionLabel}
              onAction={mirror.view.onAction}
              onDismiss={mirror.view.onDismiss}
            />
          </View>
        )}

        {walletSummary.length === 0 && status !== 'ready' ? (
          <LoadGate failed={status === 'failed'} onRetry={() => void loadWallet()} />
        ) : walletSummary.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="wallet-outline" size={64} color={theme.colors.textTertiary} />
            <Text style={styles.emptyTitle}>{t('wallet.noBalances')}</Text>
            <Text style={styles.emptySubtitle}>{t('wallet.noBalancesHint')}</Text>
            {canEdit && (
              <TouchableOpacity style={styles.primaryButton} onPress={() => router.push('/wallet/set-balance')}>
                <Text style={styles.primaryButtonText}>{t('wallet.addBalance')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <>
            <WalletBalanceCard displayCurrency={displayCurrency} />
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t('wallet.balances')}</Text>
              {hasRates && (
                <View style={styles.currencyRow} accessibilityLabel={t('wallet.displayCurrency')}>
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <TouchableOpacity
                      key={c.code}
                      style={[styles.currencyChip, displayCurrency === c.code && styles.currencyChipActive]}
                      onPress={() => setDisplayCurrency(c.code)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.currencyChipText,
                          displayCurrency === c.code && styles.currencyChipTextActive,
                        ]}
                      >
                        {c.code}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
              {showTotalCard && (
                <View style={styles.totalBalanceCard}>
                  <Text style={styles.totalBalanceLabel}>
                    {t('wallet.totalBalance', { currency: displayCurrency })}
                  </Text>
                  {/* No red for a negative total: the card IS the primary fill, and
                      red on the orange was ~1.1:1 (seen on the live build). The
                      minus sign carries the meaning; the ink stays textInverse. */}
                  <Text style={styles.totalBalanceAmount}>
                    {formatCurrency(totalInDisplayCurrency, displayCurrency)}
                  </Text>
                </View>
              )}
              {walletSummary.map((summary) => (
                <TouchableOpacity
                  key={summary.currencyCode}
                  style={styles.balanceCard}
                  onPress={() => handleEditBalance(summary.currencyCode)}
                  disabled={!canEdit}
                  activeOpacity={canEdit ? 0.7 : 1}
                >
                  <View style={styles.balanceHeader}>
                    <View style={styles.balanceHeaderLeft}>
                      <Text style={styles.currencyCode}>{summary.currencyCode}</Text>
                      {canEdit && (
                        <Ionicons
                          name="pencil-outline"
                          size={14}
                          color={theme.colors.textTertiary}
                          style={styles.editHint}
                          accessible={false}
                        />
                      )}
                    </View>
                    <Text style={[styles.currentBalance, summary.currentBalance < 0 && { color: theme.colors.danger }]}>
                      {formatCurrency(summary.currentBalance, summary.currencyCode)}
                    </Text>
                  </View>
                  <View style={styles.balanceDetails}>
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{t('wallet.initialBalance')}</Text>
                      <Text style={styles.detailValue}>{formatCurrency(summary.initialAmount, summary.currencyCode)}</Text>
                    </View>
                    {summary.totalIncomes > 0 && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>{t('wallet.totalIncome')}</Text>
                        <Text style={[styles.detailValue, { color: theme.colors.success }]}>
                          +{formatCurrency(summary.totalIncomes, summary.currencyCode)}
                        </Text>
                      </View>
                    )}
                    <View style={styles.detailRow}>
                      <Text style={styles.detailLabel}>{t('wallet.totalSpent')}</Text>
                      <Text style={[styles.detailValue, { color: theme.colors.danger }]}>
                        -{formatCurrency(summary.totalExpenses, summary.currencyCode)}
                      </Text>
                    </View>
                    {summary.totalExchangedIn > 0 && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>{t('wallet.exchangedIn')}</Text>
                        <Text style={[styles.detailValue, { color: theme.colors.success }]}>
                          +{formatCurrency(summary.totalExchangedIn, summary.currencyCode)}
                        </Text>
                      </View>
                    )}
                    {summary.totalExchangedOut > 0 && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>{t('wallet.exchangedOut')}</Text>
                        <Text style={[styles.detailValue, { color: theme.colors.warning }]}>
                          -{formatCurrency(summary.totalExchangedOut, summary.currencyCode)}
                        </Text>
                      </View>
                    )}
                    {summary.totalTransferredIn > 0 && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>{t('wallet.transferredIn')}</Text>
                        <Text style={[styles.detailValue, { color: theme.colors.success }]}>
                          +{formatCurrency(summary.totalTransferredIn, summary.currencyCode)}
                        </Text>
                      </View>
                    )}
                    {summary.totalTransferredOut > 0 && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>{t('wallet.transferredOut')}</Text>
                        <Text style={[styles.detailValue, { color: theme.colors.warning }]}>
                          -{formatCurrency(summary.totalTransferredOut, summary.currencyCode)}
                        </Text>
                      </View>
                    )}
                    {!!summary.totalAdjustments && (
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>{t('wallet.correctBalance.title')}</Text>
                        <Text
                          style={[
                            styles.detailValue,
                            { color: summary.totalAdjustments > 0 ? theme.colors.success : theme.colors.danger },
                          ]}
                        >
                          {summary.totalAdjustments > 0 ? '+' : ''}
                          {formatCurrency(summary.totalAdjustments, summary.currencyCode)}
                        </Text>
                      </View>
                    )}
                  </View>
                  {canEdit && (
                    <TouchableOpacity
                      style={styles.correctButton}
                      onPress={() =>
                        setCorrecting({
                          currencyCode: summary.currencyCode,
                          currentBalance: summary.currentBalance,
                        })
                      }
                      accessibilityRole="button"
                    >
                      <Text style={styles.correctButtonText}>{t('wallet.correctAction')}</Text>
                    </TouchableOpacity>
                  )}
                </TouchableOpacity>
              ))}
              {rateHint && (
                <View style={styles.currenciesHint}>
                  <ContextHint
                    text={rateHint.text}
                    actionLabel={rateHint.actionLabel}
                    onAction={rateHint.onAction}
                    onDismiss={rateHint.onDismiss}
                  />
                </View>
              )}
            </View>

            {canEdit && (
              <View style={styles.actions}>
                <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/wallet/set-balance')}>
                  <Ionicons name="add-circle-outline" size={20} color={theme.colors.primary} />
                  <Text style={styles.actionButtonText}>{t('wallet.setInitialBalance')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/wallet/exchange')}>
                  <Ionicons name="swap-horizontal" size={20} color={theme.colors.primary} />
                  <Text style={styles.actionButtonText}>{t('exchange.title')}</Text>
                </TouchableOpacity>
                {accounts.length > 1 && (
                  <TouchableOpacity style={styles.actionButton} onPress={() => router.push('/wallet/transfer')}>
                    <Ionicons name="arrow-forward-circle-outline" size={20} color={theme.colors.primary} />
                    <Text style={styles.actionButtonText}>{t('transfer.title')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Its own full-width row, NOT a fourth button in `actions` above: that
                row is `flexWrap` with `minWidth: 100, flex: 1` per button, so a
                fourth item wraps onto its own line and stretches full width, which
                collided with the section below (ABA-492). It also reads better as
                navigation to a management screen than as a "create" action.
                Outside the canEdit gate on purpose — a rate target is personal,
                like the display currency, and the server sets no ViewerBlockGuard
                on /rate-watches. */}
            <TouchableOpacity
              style={styles.navRow}
              onPress={() => router.push('/wallet/rate-alerts')}
              accessibilityRole="button"
            >
              <Ionicons name="notifications-outline" size={20} color={theme.colors.primary} />
              <Text style={styles.navRowText}>{t('exchange.rateAlerts')}</Text>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
            </TouchableOpacity>

            <CardCycleSection />

            {exchanges.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('exchange.recentExchanges')}</Text>
                {exchanges.slice(0, 5).map((exchange) => (
                  <TouchableOpacity key={exchange.id} style={styles.exchangeItem} activeOpacity={0.7} onPress={() => router.push({ pathname: '/wallet/exchange/[id]', params: { id: exchange.id } })}>
                    <View style={styles.exchangeInfo}>
                      <Text style={styles.exchangeDirection}>
                        {exchange.fromCurrency} → {exchange.toCurrency}
                      </Text>
                      <Text style={styles.exchangeDate}>
                        {new Date(exchange.date).toLocaleDateString(getIntlLocale())}
                      </Text>
                    </View>
                    <View style={styles.exchangeAmounts}>
                      <Text style={styles.exchangeFromAmount}>
                        -{formatCurrency(exchange.fromAmount, exchange.fromCurrency)}
                      </Text>
                      <Text style={styles.exchangeToAmount}>
                        +{formatCurrency(exchange.toAmount, exchange.toCurrency)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
                {exchanges.length > 5 && (
                  <TouchableOpacity style={styles.showAllButton} onPress={() => router.push('/wallet/exchanges')}>
                    <Text style={styles.showAllText}>{t('common.showAll')}</Text>
                    <Ionicons name="chevron-forward" size={16} color={theme.colors.primary} />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {transfers.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{t('transfer.recentTransfers')}</Text>
                {transfers.slice(0, 5).map((transfer) => {
                  const fromAccount = accounts.find((a) => a.id === transfer.fromAccountId);
                  const toAccount = accounts.find((a) => a.id === transfer.toAccountId);
                  return (
                    <TouchableOpacity
                      key={transfer.id}
                      style={styles.exchangeItem}
                      onPress={() => router.push({ pathname: '/wallet/[id]', params: { id: transfer.id } })}
                    >
                      <View style={styles.exchangeInfo}>
                        <Text style={styles.exchangeDirection}>
                          {fromAccount?.name || '...'} → {toAccount?.name || '...'}
                        </Text>
                        <Text style={styles.exchangeDate}>
                          {new Date(transfer.date).toLocaleDateString(getIntlLocale())}
                        </Text>
                      </View>
                      <View style={styles.exchangeAmounts}>
                        <Text style={styles.exchangeFromAmount}>
                          -{formatCurrency(transfer.fromAmount, transfer.fromCurrency)}
                        </Text>
                        <Text style={styles.exchangeToAmount}>
                          +{formatCurrency(transfer.toAmount, transfer.toCurrency)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
                {transfers.length > 5 && (
                  <TouchableOpacity style={styles.showAllButton} onPress={() => router.push('/wallet/transfers')}>
                    <Text style={styles.showAllText}>{t('common.showAll')}</Text>
                    <Ionicons name="chevron-forward" size={16} color={theme.colors.primary} />
                  </TouchableOpacity>
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
      <MirrorTransferSheet {...mirror.sheet} />
      {correcting && (
        <CorrectBalanceSheet
          currencyCode={correcting.currencyCode}
          currentBalance={correcting.currentBalance}
          onClose={() => setCorrecting(null)}
        />
      )}
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: theme.spacing[4],
    paddingBottom: theme.spacing[8],
  },
  title: {
    ...theme.textStyles.h1,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[6],
  },
  section: {
    marginBottom: theme.spacing[6],
  },
  hint: {
    marginBottom: theme.spacing[4],
  },
  currenciesHint: {
    marginTop: theme.spacing[1],
  },
  sectionTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[3],
  },
  totalBalanceCard: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[4],
    alignItems: 'center' as const,
  },
  totalBalanceLabel: {
    ...theme.textStyles.bodySmMedium,
    color: `${theme.colors.textInverse}CC`,
    marginBottom: theme.spacing[1],
  },
  totalBalanceAmount: {
    ...theme.textStyles.h1,
    color: theme.colors.textInverse,
  },
  currencyRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[4],
  },
  currencyChip: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1.5],
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  currencyChipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  currencyChipText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
  },
  currencyChipTextActive: {
    color: theme.colors.textInverse,
  },
  emptyState: {
    alignItems: 'center' as const,
    padding: theme.spacing[8],
  },
  emptyTitle: {
    ...theme.textStyles.bodyLargeMedium,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[4],
  },
  emptySubtitle: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[2],
    textAlign: 'center' as const,
  },
  correctButton: {
    alignSelf: 'flex-start' as const,
    marginTop: theme.spacing[3],
    paddingVertical: theme.spacing[1],
  },
  correctButtonText: { ...theme.textStyles.bodyMedium, color: theme.colors.primary },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[6],
    marginTop: theme.spacing[4],
  },
  primaryButtonText: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textInverse,
  },
  balanceCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[3],
    ...theme.shadows.md,
  },
  balanceHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    marginBottom: theme.spacing[3],
  },
  currencyCode: {
    ...theme.textStyles.h3,
    color: theme.colors.textSecondary,
  },
  balanceHeaderLeft: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
  },
  editHint: {
    opacity: 0.6,
  },
  currentBalance: {
    ...theme.textStyles.h2,
    color: theme.colors.textPrimary,
  },
  balanceDetails: {
    gap: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing[3],
  },
  detailRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
  },
  detailLabel: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  detailValue: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  actions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
    marginBottom: theme.spacing[6],
  },
  actionButton: {
    flexDirection: 'column' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[1.5],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    borderWidth: 1,
    borderColor: theme.colors.primary,
    minWidth: 100,
    flex: 1,
  },
  navRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[4],
    paddingHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[6],
  },
  navRowText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  actionButtonText: {
    ...theme.textStyles.caption,
    color: theme.colors.primary,
    textAlign: 'center' as const,
  },
  exchangeItem: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[2],
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  },
  exchangeInfo: {
    flex: 1,
  },
  exchangeDirection: {
    ...theme.textStyles.bodyLargeMedium,
    color: theme.colors.textPrimary,
  },
  exchangeDate: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[1],
  },
  exchangeAmounts: {
    alignItems: 'flex-end' as const,
  },
  exchangeFromAmount: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.danger,
  },
  exchangeToAmount: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.success,
    marginTop: theme.spacing[1],
  },
  showAllButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[3],
    gap: theme.spacing[1],
  },
  showAllText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.primary,
  },
});
