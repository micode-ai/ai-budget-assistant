import React, { useEffect, useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TwoFactorStatusResponse } from '@budget/shared-types';
import { Button } from '@/components/shared/Button';
import { api } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import { registerRestoreCredential } from '@/features/auth/restoreCredential';
import { changePasswordErrorKey, newPasswordProblem } from '@/features/auth/changePasswordError';
import { showAlert } from '@/utils/alert';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

const EMPTY = { current: '', next: '', confirm: '', code: '' };

/**
 * Change the password while signed in. Lives in `SecuritySettings`, so it is the same card on
 * the phone and the desktop pane. Hidden for a Google-only account, which has no password.
 */
export function ChangePasswordCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const setTokens = useAuthStore((s) => s.setTokens);

  // `undefined` = loading, `null` = the load failed: the form is still offered, the server decides.
  const [status, setStatus] = useState<TwoFactorStatusResponse | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  // Set when the server asks for a code the loaded status did not predict (2FA turned on since).
  const [codeAsked, setCodeAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getTwoFactorStatus().then(setStatus, () => setStatus(null));
  }, []);

  if (status === undefined || (status && !status.hasPassword)) return null;

  const needsCode = codeAsked || !!status?.enabled;

  const close = () => {
    setForm(EMPTY);
    setError(null);
    setOpen(false);
  };

  const submit = async () => {
    if (busy || !form.current || !form.next || !form.confirm) return;
    const problem = newPasswordProblem(form.next, form.confirm);
    if (problem) {
      setError(t(problem));
      return;
    }
    // A request without the code would only spend one of the limited attempts.
    if (needsCode && !form.code.trim()) {
      setError(t('changePassword.codePrompt'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const tokens = await api.changePassword({
        currentPassword: form.current,
        newPassword: form.next,
        code: form.code.trim() || undefined,
      });
      // Every earlier token is now rejected; keep this device signed in with the new pair.
      setTokens(tokens.accessToken, tokens.refreshToken);
      // The server dropped every restore credential with the old sessions, this device's included.
      const userId = useAuthStore.getState().user?.id;
      if (userId) void registerRestoreCredential(userId);
      close();
      showAlert(t('common.success'), t('changePassword.success'));
    } catch (e) {
      if ((e as { code?: string }).code === 'CHANGE_PASSWORD_CODE_REQUIRED') setCodeAsked(true);
      setError(t(changePasswordErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  const input = (field: keyof typeof EMPTY, placeholder: string, secure = true) => (
    <TextInput
      style={styles.input}
      value={form[field]}
      onChangeText={(text) => setForm((f) => ({ ...f, [field]: text }))}
      placeholder={placeholder}
      accessibilityLabel={placeholder}
      placeholderTextColor={theme.colors.textTertiary}
      secureTextEntry={secure}
      textContentType={field === 'current' ? 'password' : secure ? 'newPassword' : 'oneTimeCode'}
      autoComplete={field === 'current' ? 'current-password' : secure ? 'new-password' : 'one-time-code'}
      autoCapitalize="none"
      autoCorrect={false}
      onSubmitEditing={submit}
    />
  );

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('changePassword.title')}</Text>
      <Text style={styles.desc}>{t('changePassword.description')}</Text>
      {open ? (
        <>
          {input('current', t('changePassword.current'))}
          {input('next', t('auth.newPassword'))}
          {input('confirm', t('auth.confirmNewPassword'))}
          {needsCode && (
            <>
              <Text style={styles.desc}>{t('changePassword.codePrompt')}</Text>
              {input('code', t('twoFactor.codeOrRecovery'), false)}
            </>
          )}
          {error && <Text style={styles.error}>{error}</Text>}
          <Button label={t('changePassword.title')} onPress={submit} loading={busy} />
          <Button label={t('common.cancel')} variant="secondary" onPress={close} />
        </>
      ) : (
        <Button label={t('changePassword.title')} variant="secondary" icon="key-outline" onPress={() => setOpen(true)} />
      )}
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginTop: theme.spacing[4],
    gap: theme.spacing[3],
  },
  title: {
    ...theme.textStyles.bodyLargeMedium,
    color: theme.colors.textPrimary,
  },
  desc: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  error: {
    ...theme.textStyles.bodySm,
    color: theme.colors.danger,
  },
  input: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.textPrimary,
  },
});
