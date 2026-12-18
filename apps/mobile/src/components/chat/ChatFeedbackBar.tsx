import { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useStyles, useTheme, type Theme } from '@/theme';
import { useAccountStore } from '@/stores/accountStore';
import { useEncryptionStore } from '@/stores/encryptionStore';
import { fontFamilies } from '@/theme/typography';
import { aiApi } from '@/services/ai.api';

export const CHAT_FEEDBACK_REASONS = ['wrong_numbers', 'misunderstood', 'wrong_action', 'other'] as const;
type Reason = (typeof CHAT_FEEDBACK_REASONS)[number];
type Vote = 'up' | 'down' | null;

interface Props {
  messageId: string;
}

/**
 * Thumbs under an assistant answer; a down-vote offers reason chips and an optional comment.
 * Shared by phone and desktop chat (rendered inside ChatMessageItem). Online-only: a failed call
 * reverts the vote and says nothing — a rating is not worth a queue entry or an error dialog.
 * Hidden for accounts at encryptionTier >= 2 (they never reach the model); the API refuses them too.
 */
export function ChatFeedbackBar({ messageId }: Props) {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const accountId = useAccountStore((s) => s.currentAccountId);
  const [available, setAvailable] = useState(false);
  const [vote, setVote] = useState<Vote>(null);
  const [reason, setReason] = useState<Reason | null>(null);
  const [comment, setComment] = useState('');
  const [picking, setPicking] = useState(false);
  const [thanks, setThanks] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAvailable(false);
    if (!accountId) return;
    useEncryptionStore
      .getState()
      .getAccountTier(accountId)
      .then((tier) => {
        if (!cancelled) setAvailable(tier < 2);
      })
      .catch(() => {
        // Unknown tier: stay hidden rather than offer a control on an encrypted account.
      });
    return () => {
      cancelled = true;
    };
  }, [accountId]);

  if (!available) return null;

  const send = (rating: 'up' | 'down', r?: Reason | null, c?: string) =>
    aiApi
      .submitChatFeedback(messageId, {
        rating,
        ...(r ? { reason: r } : {}),
        ...(c?.trim() ? { comment: c.trim() } : {}),
        locale: i18n.language,
      })
      .then(() => true)
      .catch(() => {
        console.warn('[chat] feedback not sent');
        return false;
      });

  const onThumb = async (next: 'up' | 'down') => {
    if (vote === next) {
      const prev = vote;
      setVote(null);
      setPicking(false);
      setReason(null);
      try {
        await aiApi.removeChatFeedback(messageId);
      } catch {
        console.warn('[chat] feedback not removed');
        setVote(prev);
      }
      return;
    }
    setVote(next);
    setThanks(false);
    if (next === 'down') {
      setPicking(true);
      if (!(await send('down'))) {
        setVote(null);
        setPicking(false);
      }
      return;
    }
    setPicking(false);
    setReason(null);
    if (!(await send('up'))) setVote(null);
  };

  const onReason = async (r: Reason) => {
    setReason(r);
    await send('down', r, comment);
  };

  const onDone = async () => {
    if (reason || comment.trim()) await send('down', reason ?? 'other', comment);
    setPicking(false);
    setThanks(true);
  };

  const iconColor = (active: boolean) => (active ? theme.colors.primary : theme.colors.textSecondary);

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <TouchableOpacity
          onPress={() => onThumb('up')}
          accessibilityRole="button"
          accessibilityLabel={t('chat.feedback.helpful')}
          accessibilityState={{ selected: vote === 'up' }}
          hitSlop={8}
          style={styles.thumb}
        >
          <Ionicons name={vote === 'up' ? 'thumbs-up' : 'thumbs-up-outline'} size={16} color={iconColor(vote === 'up')} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onThumb('down')}
          accessibilityRole="button"
          accessibilityLabel={t('chat.feedback.notHelpful')}
          accessibilityState={{ selected: vote === 'down' }}
          hitSlop={8}
          style={styles.thumb}
        >
          <Ionicons name={vote === 'down' ? 'thumbs-down' : 'thumbs-down-outline'} size={16} color={iconColor(vote === 'down')} />
        </TouchableOpacity>
        {thanks && vote && <Text style={styles.thanks}>{t('chat.feedback.thanks')}</Text>}
      </View>
      {picking && (
        <View style={styles.picker}>
          <Text style={styles.prompt}>{t('chat.feedback.whatWrong')}</Text>
          <View style={styles.chips}>
            {CHAT_FEEDBACK_REASONS.map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => onReason(r)}
                style={[styles.chip, reason === r && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: reason === r }}
              >
                <Text style={[styles.chipText, reason === r && styles.chipTextActive]}>
                  {t(`chat.feedback.reason.${r}`)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={styles.input}
            value={comment}
            onChangeText={setComment}
            placeholder={t('chat.feedback.commentPlaceholder')}
            placeholderTextColor={theme.colors.textSecondary}
            maxLength={280}
            multiline
          />
          <TouchableOpacity onPress={onDone} style={styles.done} accessibilityRole="button">
            <Text style={styles.doneText}>{t('chat.feedback.done')}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    wrap: { marginTop: theme.spacing[2] },
    row: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing[3] },
    thumb: { padding: 2 },
    thanks: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
    picker: { marginTop: theme.spacing[2], gap: theme.spacing[2] },
    prompt: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing[2] },
    chip: {
      paddingHorizontal: theme.spacing[3],
      paddingVertical: theme.spacing[1],
      borderRadius: theme.borderRadius.xl,
      borderWidth: 1,
      borderColor: theme.colors.border,
    },
    chipActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
    chipText: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary },
    chipTextActive: { color: theme.colors.textInverse },
    input: {
      ...theme.textStyles.bodySm,
      color: theme.colors.textPrimary,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.borderRadius.md,
      paddingHorizontal: theme.spacing[2],
      paddingVertical: theme.spacing[1],
      minHeight: 36,
    },
    done: { alignSelf: 'flex-end', paddingHorizontal: theme.spacing[2], paddingVertical: theme.spacing[1] },
    doneText: { ...theme.textStyles.bodySm, color: theme.colors.primary, fontFamily: fontFamilies.semiBold },
  });
