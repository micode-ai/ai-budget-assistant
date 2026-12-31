import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAccountStore } from '@/stores/accountStore';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { AccountType, Currency } from '@budget/shared-types';
import { SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import { KeyboardAwareScreen } from '@/components/KeyboardAwareScreen';
import { PaneChildWidth } from '@/components/PaneChildWidth';
import { fontFamilies } from '@/theme/typography';

type IconName = keyof typeof Ionicons.glyphMap;

const ACCOUNT_TYPES: { type: AccountType; icon: IconName }[] = [
  { type: 'personal', icon: 'person-outline' },
  { type: 'business', icon: 'briefcase-outline' },
  { type: 'shared', icon: 'people-outline' },
  { type: 'investment', icon: 'trending-up-outline' },
  // 'trip' is a distinct creation flow (name + end date + currency, no
  // owner-only restriction concerns) handled by its own screen — selecting
  // it below navigates to /trip/new instead of driving this generic form.
  { type: 'trip', icon: 'airplane-outline' },
];

const CURRENCIES: Currency[] = SUPPORTED_CURRENCIES.map((c) => c.code);

export default function CreateAccountScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { createAccount, isLoading } = useAccountStore();

  // `partner=1` comes from the first-week card: a shared account, then straight to the invitation.
  const { partner } = useLocalSearchParams<{ partner?: string }>();
  const forPartner = partner === '1';
  const currentCurrency = useAccountStore((s) => s.currentAccount()?.currencyCode);

  const [name, setName] = useState(forPartner ? t('accounts.sharedDefaultName') : '');
  const [type, setType] = useState<AccountType>(forPartner ? 'shared' : 'personal');
  const [currencyCode, setCurrencyCode] = useState<Currency>(currentCurrency ?? 'USD');

  const handleCreate = async () => {
    if (!name.trim()) {
      showAlert(t('errors.error'), t('accounts.nameRequired'));
      return;
    }

    try {
      const account = await createAccount({ name: name.trim(), type, currencyCode });
      if (forPartner && type === 'shared') {
        // Close this modal before opening the next one, as `/trip/new` does: replacing a modal in
        // place is unreliable on native-stack.
        if (router.canDismiss()) router.dismissAll();
        router.push(`/account/invite?accountId=${account.id}`);
        return;
      }
      router.back();
    } catch (e) {
      showAlert(t('errors.error'), e instanceof Error ? e.message : t('errors.unknown'));
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAwareScreen style={styles.scrollView} contentContainerStyle={styles.content}>
        <PaneChildWidth>
          {/* Account Name */}
          <Text style={styles.label}>{t('accounts.name')}</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder={t('accounts.namePlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            autoFocus={!forPartner}
          />

          {/* Account Type */}
          <Text style={styles.label}>{t('accounts.type')}</Text>
          <View style={styles.typeRow}>
            {ACCOUNT_TYPES.map((item) => (
              <TouchableOpacity
                key={item.type}
                style={[
                  styles.typeCard,
                  type === item.type && styles.typeCardActive,
                ]}
                onPress={() =>
                  item.type === 'trip' ? router.push('/trip/new') : setType(item.type)
                }
              >
                <Ionicons
                  name={item.icon}
                  size={28}
                  color={type === item.type ? theme.colors.primary : theme.colors.textTertiary}
                />
                <Text
                  style={[
                    styles.typeLabel,
                    type === item.type && styles.typeLabelActive,
                  ]}
                >
                  {t(`accounts.types.${item.type}`)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Currency */}
          <Text style={styles.label}>{t('accounts.currency')}</Text>
          <View style={styles.currencyRow}>
            {CURRENCIES.map((c) => (
              <TouchableOpacity
                key={c}
                style={[
                  styles.currencyChip,
                  currencyCode === c && styles.currencyChipActive,
                ]}
                onPress={() => setCurrencyCode(c)}
              >
                <Text
                  style={[
                    styles.currencyText,
                    currencyCode === c && styles.currencyTextActive,
                  ]}
                >
                  {c}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Create Button */}
          <TouchableOpacity
            style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
            onPress={handleCreate}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color={theme.colors.textInverse} />
            ) : (
              <Text style={styles.submitButtonText}>{t('accounts.create')}</Text>
            )}
          </TouchableOpacity>
        </PaneChildWidth>
      </KeyboardAwareScreen>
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
    padding: theme.spacing[5],
  },
  label: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
    marginTop: theme.spacing[4],
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3.5],
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  typeRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[3],
  },
  typeCard: {
    width: '47%' as unknown as number,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[4],
    paddingHorizontal: theme.spacing[3],
    borderWidth: 2,
    borderColor: theme.colors.border,
    gap: theme.spacing[1.5],
  },
  typeCardActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  typeLabel: {
    fontSize: 12,
    fontFamily: fontFamilies.medium,
    color: theme.colors.textTertiary,
  },
  typeLabelActive: {
    color: theme.colors.primary,
    fontWeight: '600' as const,
  },
  currencyRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  currencyChip: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2.5],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius['2xl'],
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  currencyChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  currencyText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textSecondary,
  },
  currencyTextActive: {
    color: theme.colors.primary,
    fontWeight: '600' as const,
  },
  submitButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    alignItems: 'center' as const,
    marginTop: theme.spacing[8],
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.textInverse,
  },
});
