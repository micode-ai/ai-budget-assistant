import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, Linking, Platform, ActivityIndicator } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { useTranslation } from 'react-i18next';
import type { TwoFactorStatusResponse, TwoFactorSetupResponse } from '@budget/shared-types';
import { Button } from '@/components/shared/Button';
import { api } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import { registerRestoreCredential } from '@/features/auth/restoreCredential';
import { showAlert } from '@/utils/alert';
import { twoFactorErrorKey } from '@/features/auth/twoFactorError';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

type Step =
  | { name: 'idle' }
  | { name: 'password' }
  | { name: 'scan'; setup: TwoFactorSetupResponse }
  | { name: 'codes'; codes: string[] }
  | { name: 'disable' };

/**
 * Two-factor sign-in (TOTP): enrol, show the recovery codes once, turn off.
 * Lives in `SecuritySettings`, so it is the same card on the phone and the desktop pane.
 */
export function TwoFactorCard() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const setTokens = useAuthStore((s) => s.setTokens);

  // `undefined` = loading, `null` = the load failed. Neither may read as "off".
  const [status, setStatus] = useState<TwoFactorStatusResponse | null | undefined>(undefined);
  const [step, setStep] = useState<Step>({ name: 'idle' });
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus(undefined);
    try {
      setStatus(await api.getTwoFactorStatus());
    } catch {
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  /** Keeps this device signed in, and re-registers the restore credential dropped with the sessions. */
  const keepThisDevice = (accessToken: string, refreshToken: string) => {
    setTokens(accessToken, refreshToken);
    const userId = useAuthStore.getState().user?.id;
    if (userId) void registerRestoreCredential(userId);
  };

  const goTo = (next: Step) => {
    setValue('');
    setError(null);
    setStep(next);
  };

  const run = async (action: () => Promise<void>) => {
    if (busy || !value.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(t(twoFactorErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  const handleSetup = () =>
    run(async () => goTo({ name: 'scan', setup: await api.setupTwoFactor(value) }));

  const handleEnable = () =>
    run(async () => {
      const { recoveryCodes, accessToken, refreshToken } = await api.enableTwoFactor(value.trim());
      // Other sessions are ended; keep this device signed in with the new pair.
      keepThisDevice(accessToken, refreshToken);
      setStatus((s) => s && { ...s, enabled: true, recoveryCodesLeft: recoveryCodes.length });
      goTo({ name: 'codes', codes: recoveryCodes });
    });

  const handleDisable = () =>
    run(async () => {
      // Every earlier token is now rejected; keep this device signed in with the new pair.
      const tokens = await api.disableTwoFactor(value.trim());
      keepThisDevice(tokens.accessToken, tokens.refreshToken);
      setStatus((s) => s && { ...s, enabled: false, recoveryCodesLeft: 0 });
      goTo({ name: 'idle' });
      showAlert(t('common.success'), t('twoFactor.disabled'));
    });

  const copy = async (text: string) => {
    await Clipboard.setStringAsync(text);
    showAlert(t('common.success'), t('twoFactor.copied'));
  };

  // A server with no key, and nothing enrolled: there is nothing to offer.
  if (status && !status.available && !status.enabled) return null;

  const input = (props: { placeholder: string; secure?: boolean; numeric?: boolean; onSubmit: () => void }) => (
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={setValue}
      placeholder={props.placeholder}
      placeholderTextColor={theme.colors.textTertiary}
      secureTextEntry={props.secure}
      keyboardType={props.numeric ? 'number-pad' : 'default'}
      autoCapitalize="none"
      autoCorrect={false}
      onSubmitEditing={props.onSubmit}
    />
  );

  const body = () => {
    if (status === undefined) return <ActivityIndicator color={theme.colors.primary} />;
    if (status === null) {
      return (
        <>
          <Text style={styles.desc}>{t('twoFactor.loadFailed')}</Text>
          <Button label={t('common.retry')} variant="secondary" onPress={load} />
        </>
      );
    }

    switch (step.name) {
      case 'password':
        return (
          <>
            <Text style={styles.desc}>{t('twoFactor.passwordPrompt')}</Text>
            {input({ placeholder: t('auth.password'), secure: true, onSubmit: handleSetup })}
            <Button label={t('twoFactor.continue')} onPress={handleSetup} loading={busy} />
            <Button label={t('common.cancel')} variant="secondary" onPress={() => goTo({ name: 'idle' })} />
          </>
        );
      case 'scan':
        return (
          <>
            <Text style={styles.desc}>{t('twoFactor.scanPrompt')}</Text>
            <View style={styles.qr}>
              <QRCode value={step.setup.otpauthUri} size={200} backgroundColor="#FFFFFF" color="#000000" />
            </View>
            {Platform.OS !== 'web' && (
              <Button
                label={t('twoFactor.openApp')}
                variant="secondary"
                onPress={() => {
                  Linking.openURL(step.setup.otpauthUri).catch(() => setError(t('twoFactor.noApp')));
                }}
              />
            )}
            <Text style={styles.desc}>{t('twoFactor.manualKey')}</Text>
            <Text selectable style={styles.mono}>{step.setup.secret}</Text>
            <Button label={t('common.copy')} variant="secondary" size="sm" onPress={() => copy(step.setup.secret)} />
            <Text style={styles.desc}>{t('twoFactor.codePrompt')}</Text>
            {input({ placeholder: t('twoFactor.codePlaceholder'), numeric: true, onSubmit: handleEnable })}
            <Button label={t('twoFactor.confirm')} onPress={handleEnable} loading={busy} />
            <Button label={t('common.cancel')} variant="secondary" onPress={() => goTo({ name: 'idle' })} />
          </>
        );
      case 'codes':
        return (
          <>
            <Text style={styles.title}>{t('twoFactor.recoveryTitle')}</Text>
            <Text style={styles.desc}>{t('twoFactor.recoveryDesc')}</Text>
            <Text selectable style={styles.mono}>{step.codes.join('\n')}</Text>
            <Button label={t('common.copy')} variant="secondary" icon="copy-outline" onPress={() => copy(step.codes.join('\n'))} />
            <Button label={t('twoFactor.savedCodes')} onPress={() => goTo({ name: 'idle' })} />
          </>
        );
      case 'disable':
        return (
          <>
            <Text style={styles.desc}>{t('twoFactor.disablePrompt')}</Text>
            {input({ placeholder: t('twoFactor.codeOrRecovery'), onSubmit: handleDisable })}
            <Button label={t('twoFactor.turnOff')} variant="danger" onPress={handleDisable} loading={busy} />
            <Button label={t('common.cancel')} variant="secondary" onPress={() => goTo({ name: 'idle' })} />
          </>
        );
      default:
        if (status.enabled) {
          return (
            <>
              <Text style={styles.on}>{t('twoFactor.on')}</Text>
              <Text style={styles.desc}>{t('twoFactor.codesLeft', { left: status.recoveryCodesLeft })}</Text>
              <Button label={t('twoFactor.turnOff')} variant="secondary" onPress={() => goTo({ name: 'disable' })} />
            </>
          );
        }
        return status.hasPassword ? (
          <Button label={t('twoFactor.turnOn')} icon="shield-checkmark-outline" onPress={() => goTo({ name: 'password' })} />
        ) : (
          <Text style={styles.desc}>{t('twoFactor.googleOnly')}</Text>
        );
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('twoFactor.title')}</Text>
      <Text style={styles.desc}>{t('twoFactor.description')}</Text>
      {body()}
      {error && <Text style={styles.error}>{error}</Text>}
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
  on: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.success,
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
  // A QR code needs a white quiet zone in dark mode too.
  qr: {
    alignSelf: 'center' as const,
    backgroundColor: '#FFFFFF',
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
  },
  mono: {
    fontFamily: 'monospace',
    fontSize: 15,
    lineHeight: 24,
    textAlign: 'center' as const,
    color: theme.colors.textPrimary,
  },
});
