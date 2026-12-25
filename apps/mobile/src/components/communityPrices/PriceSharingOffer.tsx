import { useTranslation } from 'react-i18next';
import { ConsentSheet } from '@/components/shared/ConsentSheet';
import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { usePriceSharingOffer } from '@/hooks/usePriceSharingOffer';

/**
 * The one-time offer to share anonymous prices, mounted in `app/_layout.tsx` and shown after a
 * saved receipt scan. This is consent: only the button opts in, every other way out does not.
 */
export function PriceSharingOffer() {
  const { t } = useTranslation();
  const centered = useIsDesktopWeb();
  const { visible, accept, dismiss } = usePriceSharingOffer();

  if (!visible) return null;

  return (
    <ConsentSheet
      centered={centered}
      icon="pricetags-outline"
      title={t('communityPrices.contributeCtaTitle')}
      body={t('communityPrices.contributeCtaBody')}
      primaryLabel={t('communityPrices.contributeCtaButton')}
      onPrimary={accept}
      secondaryLabel={t('captureSuggestion.notNow')}
      onSecondary={dismiss}
      onDismiss={dismiss}
      dismissLabel={t('captureSuggestion.notNow')}
    />
  );
}
