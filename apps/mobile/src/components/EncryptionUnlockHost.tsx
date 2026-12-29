import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Platform } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { finishUnlock } from '@/features/encryption/finishUnlock';
import { useEncryptionPromptStore } from '@/stores/encryptionPromptStore';
import { useEncryptionStore } from '@/stores/encryptionStore';

/** Asks for the encryption passphrase when a change cannot be sealed, on phone and desktop web. */
export function EncryptionUnlockHost() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const visible = useEncryptionPromptStore((s) => s.visible);
  const putOff = useEncryptionPromptStore((s) => s.putOff);
  const hide = useEncryptionPromptStore((s) => s.hide);
  const unlock = useEncryptionStore((s) => s.unlock);
  const [passphrase, setPassphrase] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const { setHostMounted, reset } = useEncryptionPromptStore.getState();
    setHostMounted(true);
    return () => {
      setHostMounted(false);
      reset();
    };
  }, []);

  useEffect(() => {
    setPassphrase('');
    setFailed(false);
  }, [visible]);

  if (!visible) return null;

  const submit = async () => {
    if (!passphrase || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await unlock(passphrase);
      await finishUnlock();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const openRecovery = () => {
    // What waits is sent after the recovery.
    hide();
    router.push('/settings/security');
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={putOff}>
      <View style={[styles.backdrop, { paddingTop: insets.top + theme.spacing[6] }]}>
        <View role="dialog" aria-modal style={styles.panel}>
          <Text style={styles.title}>{t('encryption.unlockToSaveTitle')}</Text>
          <Text style={styles.note}>{t(Platform.OS === 'web' ? 'encryption.unlockToSaveDescWeb' : 'encryption.unlockToSaveDesc')}</Text>
          <TextInput
            style={styles.input}
            value={passphrase}
            onChangeText={setPassphrase}
            onSubmitEditing={submit}
            placeholder={t('encryption.passphrasePlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            accessibilityLabel={t('encryption.passphrase')}
            secureTextEntry
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="done"
          />
          {failed ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t('encryption.unlockFailed')}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <Button label={t('encryption.notNow')} variant="ghost" size="sm" onPress={putOff} disabled={busy} />
            <Button
              label={t(busy ? 'encryption.unlocking' : 'encryption.unlockButton')}
              size="sm"
              onPress={submit}
              disabled={!passphrase || busy}
            />
          </View>
          <Button label={t('encryption.forgotPassphrase')} variant="ghost" size="sm" onPress={openRecovery} disabled={busy} />
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  backdrop: {
    flex: 1,
    alignItems: 'center' as const,
    // Native: kept at the top so the keyboard does not cover the buttons.
    justifyContent: Platform.OS === 'web' ? ('center' as const) : ('flex-start' as const),
    padding: theme.spacing[6],
    backgroundColor: theme.colors.overlay,
  },
  panel: {
    width: '100%' as const,
    maxWidth: 420,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    gap: theme.spacing[2],
  },
  title: { ...theme.textStyles.h3, color: theme.colors.textPrimary },
  note: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  input: {
    ...theme.textStyles.bodySm,
    minHeight: 48,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
    color: theme.colors.textPrimary,
  },
  error: { ...theme.textStyles.bodySm, color: theme.colors.danger },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[2],
  },
});
