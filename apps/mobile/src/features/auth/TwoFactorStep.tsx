import React, { useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/shared/Button';
import { useAuthStore } from '@/stores/authStore';
import { showAlert } from '@/utils/alert';
import { useTheme, useStyles, type Theme } from '@/theme';
import { twoFactorErrorKey } from './twoFactorError';

interface Props {
  challengeToken: string;
  /** The password step is too old: start over. */
  onExpired: () => void;
  onCancel: () => void;
}

/** The second step of the sign-in screen: a 6-digit code, or a recovery code. */
export function TwoFactorStep({ challengeToken, onExpired, onCancel }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const loginTwoFactor = useAuthStore((s) => s.loginTwoFactor);
  const isLoading = useAuthStore((s) => s.isLoading);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (isLoading || !code.trim()) return;
    setError(null);
    try {
      const { recoveryCodeUsed, recoveryCodesLeft } = await loginTwoFactor(challengeToken, code.trim());
      router.replace('/(tabs)');
      if (recoveryCodeUsed) {
        showAlert(t('twoFactor.title'), t('twoFactor.recoveryUsed', { left: recoveryCodesLeft }));
      }
    } catch (e) {
      const key = twoFactorErrorKey(e);
      if (key === 'twoFactor.expired') onExpired();
      else setError(t(key));
    }
  };

  return (
    <View style={styles.form}>
      <Text style={styles.title}>{t('twoFactor.title')}</Text>
      <Text style={styles.desc}>{t('twoFactor.loginPrompt')}</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <TextInput
        style={styles.input}
        value={code}
        onChangeText={setCode}
        placeholder={t('twoFactor.codeOrRecovery')}
        placeholderTextColor={theme.colors.textTertiary}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        returnKeyType="go"
        onSubmitEditing={submit}
        autoFocus
      />
      <Button label={t('twoFactor.confirm')} onPress={submit} loading={isLoading} />
      <Button label={t('common.cancel')} variant="secondary" onPress={onCancel} />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  form: {
    gap: theme.spacing[4],
  },
  title: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    textAlign: 'center' as const,
  },
  desc: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
  },
  error: {
    ...theme.textStyles.bodySm,
    color: theme.colors.danger,
    textAlign: 'center' as const,
  },
  input: {
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3.5],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.textStyles.bodyLarge,
    color: theme.colors.textPrimary,
  },
});
