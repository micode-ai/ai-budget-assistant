import React, { useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { showAlert } from '@/utils/alert';
import { Button } from '@/components/shared/Button';
import { COMMENT_MAX_LENGTH, canSendComment } from '@/features/transactionComments/transactionComments';

interface Props {
  onSend: (body: string) => Promise<boolean>;
  disabled?: boolean;
  autoFocus?: boolean;
}

/** Shown when this few characters remain, so the counter is not noise on every keystroke. */
const COUNTER_FROM = 100;

/**
 * The comment input (ABA-917). Viewers may comment, so it is never gated on
 * `canEdit`. A failed send keeps the draft — the text is the user's work.
 */
export function TransactionCommentComposer({ onSend, disabled = false, autoFocus = false }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const left = COMMENT_MAX_LENGTH - draft.length;
  const sendable = !disabled && !sending && canSendComment(draft);

  const send = async () => {
    if (!sendable) return;
    setSending(true);
    const ok = await onSend(draft);
    setSending(false);
    if (ok) setDraft('');
    else showAlert(t('common.error'), t('transactionComments.sendFailed'));
  };

  return (
    <View style={styles.root}>
      <TextInput
        value={draft}
        onChangeText={setDraft}
        placeholder={t('transactionComments.placeholder')}
        placeholderTextColor={theme.colors.textTertiary}
        multiline
        maxLength={COMMENT_MAX_LENGTH}
        editable={!disabled}
        autoFocus={autoFocus}
        style={styles.input}
        accessibilityLabel={t('transactionComments.placeholder')}
      />
      <View style={styles.footer}>
        <Text style={styles.counter}>
          {left <= COUNTER_FROM ? t('transactionComments.charsLeft', { n: left }) : ''}
        </Text>
        <Button
          label={t('transactionComments.send')}
          onPress={send}
          size="sm"
          icon="send"
          loading={sending}
          disabled={!sendable}
        />
      </View>
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  root: {
    gap: theme.spacing[2],
  },
  input: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2.5],
    minHeight: 44,
    maxHeight: 140,
    textAlignVertical: 'top' as const,
  },
  footer: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
  },
  counter: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    flex: 1,
  },
});
