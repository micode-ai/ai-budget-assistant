import { useTranslation } from 'react-i18next';
import { ConsentSheet } from '@/components/shared/ConsentSheet';
import type { LeafletConsentNoticeState } from '@/features/leaflets/useLeafletConsentNotice';

interface LeafletConsentNoticeProps {
  notice: LeafletConsentNoticeState;
  /** Desktop web (>= 1024): a centred dialog instead of a bottom sheet. */
  centered?: boolean;
}

/**
 * One-time notice for users who already share community prices: leaflet promo prices are now
 * shared the same anonymous way. Shown once (see `useLeafletConsentNotice`); a scrim tap or the
 * back button counts as "OK" - the notice informs, it does not block reading the leaflet.
 */
export function LeafletConsentNotice({ notice, centered = false }: LeafletConsentNoticeProps) {
  const { t } = useTranslation();

  if (!notice.visible) return null;

  return (
    <ConsentSheet
      centered={centered}
      icon="people-outline"
      title={t('leaflets.consentTitle')}
      body={t('leaflets.consentBody')}
      primaryLabel={t('leaflets.consentOk')}
      onPrimary={notice.acknowledge}
      secondaryLabel={t('leaflets.consentDecline')}
      onSecondary={notice.decline}
      onDismiss={notice.acknowledge}
      dismissLabel={t('leaflets.consentOk')}
    />
  );
}
