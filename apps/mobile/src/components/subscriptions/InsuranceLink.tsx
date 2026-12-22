import React from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/shared/Button';

/** The way from the subscriptions list to the insurance view of the same rows. */
export function InsuranceLink() {
  const { t } = useTranslation();
  return (
    <Button
      label={t('insurance.openRow')}
      icon="umbrella-outline"
      variant="secondary"
      onPress={() => router.push('/insurance' as any)}
      style={{ marginBottom: 12, width: '100%', maxWidth: 480, alignSelf: 'center' }}
    />
  );
}
