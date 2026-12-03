import { useRef, useState } from 'react';
import { Share, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { showAlert } from '@/utils/alert';
import { useAccountStore } from '@/stores/accountStore';
import { tripApi } from '@/services/trip.api';
import { playLinkFor } from '@/features/share/shareApp';
import { buildRecapFooter, buildRecapLines, buildRecapText } from '@/features/trip/tripRecap';
import { useTheme, useStyles, type Theme } from '@/theme';
import { TripRecapShareCard, type TripRecapShareCardHandle } from './TripRecapShareCard';

/** "Share trip recap" row — shown only once the trip has ended (settling or archived). */
export function TripRecapEntry({ accountId }: { accountId: string }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const account = useAccountStore((s) => s.accounts.find((a) => a.id === accountId));
  const card = useRef<TripRecapShareCardHandle>(null);
  const [busy, setBusy] = useState(false);

  if (account?.tripStatus !== 'settling' && account?.tripStatus !== 'archived') return null;

  const onShare = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const recap = await tripApi.getRecap(accountId);
      const shared = await (card.current?.share({
        title: t('trip.recapTitle', { name: account.name }),
        lines: buildRecapLines(recap, t),
        footer: buildRecapFooter(recap, t),
      }) ?? Promise.resolve(false));
      if (!shared) {
        await Share.share({
          message: buildRecapText(recap, t, account.name, playLinkFor('share-image', 'trip-recap')),
        });
      }
    } catch (e) {
      console.warn('[TripRecapEntry] share failed', e);
      showAlert(t('trip.recapShare'), t('trip.recapFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TouchableOpacity style={styles.row} onPress={onShare} disabled={busy} accessibilityRole="button">
        {busy ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : (
          <Ionicons name="share-social-outline" size={20} color={theme.colors.primary} />
        )}
        <Text style={styles.text}>{t('trip.recapShare')}</Text>
      </TouchableOpacity>
      <TripRecapShareCard ref={card} />
    </>
  );
}

const createStyles = (theme: Theme) => ({
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    padding: theme.spacing[4],
    marginBottom: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.surface,
  },
  text: {
    ...theme.textStyles.body,
    color: theme.colors.primary,
    flex: 1,
  },
});
