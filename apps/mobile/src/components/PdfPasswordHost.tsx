import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, Pressable, Platform, type TextStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { Button } from '@/components/shared/Button';
import { usePdfPasswordStore } from '@/stores/pdfPasswordStore';

/**
 * Web masks a plain text field instead of using `type="password"`: Chrome ignores `autoComplete="off"`
 * on a password field, so it filled in the saved account password (and the e-mail into the search
 * behind the dialog), and would offer to save the PDF password over it.
 */
const WEB_MASK = { WebkitTextSecurity: 'disc' } as unknown as TextStyle;

/** The one "this PDF is locked" dialog for every upload path, on phone and desktop web. */
export function PdfPasswordHost() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const prompt = usePdfPasswordStore((s) => s.prompt);
  const answer = usePdfPasswordStore((s) => s.answer);
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);

  // Every question starts with an empty, masked field, and nothing stays behind after it.
  useEffect(() => {
    setPassword('');
    setVisible(false);
  }, [prompt]);

  if (!prompt) return null;

  const submit = () => {
    if (password) answer(password);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => answer(null)}>
      <View style={[styles.backdrop, { paddingTop: insets.top + theme.spacing[6] }]}>
        <View role="dialog" aria-modal style={styles.panel}>
          <Text style={styles.title}>{t('pdfPassword.title')}</Text>
          {prompt.fileName ? (
            <Text style={styles.fileName} numberOfLines={1}>
              {prompt.fileName}
            </Text>
          ) : null}
          <View style={styles.field}>
            <TextInput
              style={[styles.input, Platform.OS === 'web' && !visible && WEB_MASK]}
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={submit}
              placeholder={t('pdfPassword.placeholder')}
              placeholderTextColor={theme.colors.textTertiary}
              accessibilityLabel={t('pdfPassword.placeholder')}
              secureTextEntry={Platform.OS !== 'web' && !visible}
              maxLength={128}
              autoFocus
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              textContentType="none"
              returnKeyType="done"
            />
            <Pressable
              onPress={() => setVisible((v) => !v)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={t(visible ? 'pdfPassword.hide' : 'pdfPassword.show')}
            >
              <Ionicons
                name={visible ? 'eye-off-outline' : 'eye-outline'}
                size={20}
                color={theme.colors.textSecondary}
              />
            </Pressable>
          </View>
          {prompt.incorrect ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t('pdfPassword.incorrect')}
            </Text>
          ) : null}
          <Text style={styles.note}>{t('pdfPassword.privacy')}</Text>
          <View style={styles.actions}>
            <Button label={t('common.cancel')} variant="ghost" size="sm" onPress={() => answer(null)} />
            <Button label={t('pdfPassword.unlock')} size="sm" onPress={submit} disabled={!password} />
          </View>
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
  fileName: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  field: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.lg,
    paddingHorizontal: theme.spacing[3],
  },
  input: {
    ...theme.textStyles.bodySm,
    flex: 1,
    minHeight: 48,
    color: theme.colors.textPrimary,
  },
  error: { ...theme.textStyles.bodySm, color: theme.colors.danger },
  note: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[2],
  },
});
