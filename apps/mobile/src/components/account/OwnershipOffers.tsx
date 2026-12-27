import { useState } from 'react';
import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { OwnershipTransferSummary } from '@budget/shared-types';
import { useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { api } from '@/services/api';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { toIntlLocale } from '@budget/shared-utils';
import { showHandoverError } from './handoverError';

interface Props {
  offers: OwnershipTransferSummary[];
  /** Called after an offer was answered or cancelled, successfully or not. */
  onChanged: () => void | Promise<void>;
}

/** One card per open offer: Accept / Decline for the recipient, Cancel for the owner. */
export function OwnershipOffers({ offers, onChanged }: Props) {
  const { t, i18n } = useTranslation();
  const styles = useStyles(createStyles);
  const userId = useAuthStore((s) => s.user?.id);
  const [busyId, setBusyId] = useState<string | null>(null);

  const run = async (accountId: string, action: () => Promise<unknown>) => {
    setBusyId(accountId);
    try {
      await action();
    } catch (e) {
      showHandoverError(t, e);
    } finally {
      // Also after a failure or a cancel: the offer may have been accepted meanwhile, changing my role.
      await useAccountStore.getState().loadAccountsFromServer();
      await onChanged();
      setBusyId(null);
    }
  };

  return (
    <>
      {offers.map((offer) => {
        const incoming = offer.toUserId === userId;
        const busy = busyId === offer.accountId;
        const date = new Date(offer.expiresAt).toLocaleDateString(toIntlLocale(i18n.language), {
          day: 'numeric',
          month: 'long',
        });
        return (
          <View key={offer.accountId} style={styles.card}>
            <Text style={styles.text}>
              {incoming
                ? t('accounts.handover.incoming', { name: offer.fromUserName, account: offer.accountName })
                : t('accounts.handover.outgoing', { name: offer.toUserName, account: offer.accountName })}
            </Text>
            <Text style={styles.hint}>
              {incoming ? `${t('accounts.handover.incomingHint')} ` : ''}
              {t('accounts.handover.validUntil', { date })}
            </Text>
            <View style={styles.actions}>
              {incoming && (
                <Button
                  size="sm"
                  label={t('accounts.handover.accept')}
                  loading={busy}
                  onPress={() => void run(offer.accountId, () => api.acceptOwnership(offer.accountId))}
                />
              )}
              <Button
                size="sm"
                variant="secondary"
                label={t(incoming ? 'accounts.handover.decline' : 'accounts.handover.cancelOffer')}
                disabled={busy}
                onPress={() => void run(offer.accountId, () => api.withdrawOwnershipOffer(offer.accountId))}
              />
            </View>
          </View>
        );
      })}
    </>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    gap: theme.spacing[2],
  },
  text: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  hint: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  actions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
});
