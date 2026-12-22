import React from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/shared/Button';

/** The way from the debts screen (informal debts) to bank loans. */
export function LoansLink() {
  const { t } = useTranslation();
  return (
    <Button
      label={t('loans.title')}
      icon="home-outline"
      variant="secondary"
      onPress={() => router.push('/loans' as any)}
      style={{ marginBottom: 12, alignSelf: 'stretch' }}
    />
  );
}
