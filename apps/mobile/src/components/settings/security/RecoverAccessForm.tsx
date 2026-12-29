import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/shared/Button';
import { finishUnlock } from '@/features/encryption/finishUnlock';
import { useEncryptionStore } from '@/stores/encryptionStore';
import { useStyles, useTheme, type Theme } from '@/theme';

/** Forgotten passphrase: the recovery key sets a new one. Hands back the next recovery key to show. */
export function RecoverAccessForm({ onRecovered }: { onRecovered: (recoveryKey: string) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const recoverWithKey = useEncryptionStore((s) => s.recoverWithKey);
  const [recoveryKey, setRecoveryKey] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (passphrase.length < 8) return setError(t('encryption.passphraseMin'));
    if (passphrase !== confirm) return setError(t('encryption.passphraseMismatch'));
    setError(null);
    setBusy(true);
    try {
      const next = await recoverWithKey(recoveryKey.trim(), passphrase);
      await finishUnlock();
      onRecovered(next.recoveryKey);
    } catch (e) {
      const { code, message } = (e ?? {}) as { code?: string; message?: string };
      if (code === 'INVALID_RECOVERY_KEY') setError(t('encryption.recoveryKeyInvalid'));
      else if (code === 'RECOVERY_KEY_OUTDATED') setError(t('encryption.recoveryKeyOutdated'));
      else setError(message || t('errors.unknown'));
    } finally {
      setBusy(false);
    }
  };

  const field = (value: string, onChange: (v: string) => void, label: string, secret: boolean) => (
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChange}
      placeholder={label}
      placeholderTextColor={theme.colors.textTertiary}
      accessibilityLabel={label}
      secureTextEntry={secret}
      autoCapitalize={secret ? 'none' : 'characters'}
      autoCorrect={false}
      autoComplete="off"
    />
  );

  return (
    <View style={styles.form}>
      <Text style={styles.note}>{t('encryption.recoverDesc')}</Text>
      {field(recoveryKey, setRecoveryKey, t('encryption.recoveryKeyPlaceholder'), false)}
      {field(passphrase, setPassphrase, t('encryption.newPassphrase'), true)}
      {field(confirm, setConfirm, t('encryption.passphraseConfirm'), true)}
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button
        label={t(busy ? 'encryption.recovering' : 'encryption.recoverAccess')}
        onPress={submit}
        disabled={busy || !recoveryKey.trim() || !passphrase || !confirm}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  form: { gap: theme.spacing[3] },
  note: { ...theme.textStyles.bodySm, color: theme.colors.textTertiary },
  input: {
    ...theme.textStyles.bodySm,
    minHeight: 44,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing[3],
    color: theme.colors.textPrimary,
  },
  error: { ...theme.textStyles.bodySm, color: theme.colors.danger },
});
