import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import type { CreateWishlistItemDto, WishlistItem } from '@budget/shared-types';
import { formatCurrency, SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import { Button } from '@/components/shared/Button';
import { Skeleton } from '@/components/shared/Skeleton';
import {
  displayStatus,
  formatTimeLeft,
  parseCustomDays,
  parsePrice,
  WAIT_PRESETS,
  waitLabel,
  waitProgress,
} from '@/features/wishlist/wishlistDisplay';
import { useTheme, useStyles, type Theme } from '@/theme';

/* ─────────────────────────── Item card ─────────────────────────── */

export interface WishlistItemCardProps {
  item: WishlistItem;
  now: number;
  canEdit: boolean;
  busy: boolean;
  verdict: string | null;
  onBuy: (item: WishlistItem) => void;
  onDrop: (item: WishlistItem) => void;
  onDelete: (item: WishlistItem) => void;
  /** Desktop: tighter padding, actions on the right of the row. */
  dense?: boolean;
}

/**
 * One open want. A waiting item shows its countdown and how much of the wait
 * has passed; a ready one asks "still want it?". The verdict line is
 * informational only — same colour whatever it says, never a warning tone,
 * because the decision stays the user's.
 */
export function WishlistItemCard({
  item,
  now,
  canEdit,
  busy,
  verdict,
  onBuy,
  onDrop,
  onDelete,
  dense,
}: WishlistItemCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const ready = displayStatus(item, now) === 'ready';
  const timeLeft = ready ? null : formatTimeLeft(item.remindAt, now, t);
  const progress = waitProgress(item, now);

  return (
    <View style={[styles.card, dense && styles.cardDense]} accessibilityLabel={item.name}>
      <View style={styles.headRow}>
        <View style={styles.headText}>
          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.meta}>
            {ready
              ? t('wishlist.readyMeta', { wait: waitLabel(item.waitHours, t) })
              : t('wishlist.timeLeft', { time: timeLeft ?? '' })}
          </Text>
        </View>
        <Text style={styles.price}>{formatCurrency(item.price, item.currency)}</Text>
      </View>

      {!ready && (
        <View
          style={styles.track}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
        >
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      )}

      {ready && <Text style={styles.readyPrompt}>{t('wishlist.readyPrompt')}</Text>}

      {verdict && (
        <View style={styles.verdictRow}>
          <Ionicons name="information-circle-outline" size={16} color={theme.colors.textSecondary} />
          <Text style={styles.verdict}>{verdict}</Text>
        </View>
      )}

      {item.url ? (
        <Pressable
          onPress={() => void Linking.openURL(item.url!)}
          accessibilityRole="link"
          style={styles.link}
          hitSlop={8}
        >
          <Ionicons name="open-outline" size={14} color={theme.colors.textLink} />
          <Text style={styles.linkText}>{t('wishlist.openLink')}</Text>
        </Pressable>
      ) : null}

      {canEdit && (
        <View style={styles.actions}>
          <Button
            label={t('wishlist.buy')}
            onPress={() => onBuy(item)}
            variant={ready ? 'primary' : 'secondary'}
            size="sm"
            disabled={busy}
            accessibilityLabel={`${t('wishlist.buy')}: ${item.name}`}
          />
          <Button
            label={t('wishlist.drop')}
            onPress={() => onDrop(item)}
            variant="secondary"
            size="sm"
            disabled={busy}
            accessibilityLabel={`${t('wishlist.drop')}: ${item.name}`}
          />
          <View style={styles.spacer} />
          <Pressable
            onPress={() => onDelete(item)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`${t('common.delete')}: ${item.name}`}
            hitSlop={8}
            style={styles.iconButton}
          >
            <Ionicons name="trash-outline" size={18} color={theme.colors.textTertiary} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

/* ─────────────────────────── Sections ─────────────────────────── */

export function WishlistSectionTitle({ title, count }: { title: string; count: number }) {
  const styles = useStyles(createStyles);
  return (
    <Text style={styles.sectionTitle} accessibilityRole="header">
      {`${title} · ${count}`}
    </Text>
  );
}

/** "Saved by waiting": per-currency, never summed across currencies, always framed as an estimate. */
export function SavedByWaitingCard({
  saved,
  droppedCount,
}: {
  saved: { currency: string; amount: number }[];
  droppedCount: number;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.card}>
      <View style={styles.savedTitleRow}>
        <Ionicons name="hourglass-outline" size={18} color={theme.colors.primary} />
        <Text style={styles.savedTitle}>{t('wishlist.savedTitle')}</Text>
      </View>
      {saved.length > 0 ? (
        <>
          {saved.map((s) => (
            <Text key={s.currency} style={styles.savedAmount}>
              {`≈ ${formatCurrency(s.amount, s.currency)}`}
            </Text>
          ))}
          <Text style={styles.savedNote}>{t('wishlist.savedEstimate', { count: droppedCount })}</Text>
        </>
      ) : (
        <Text style={styles.savedNote}>{t('wishlist.savedEmpty')}</Text>
      )}
    </View>
  );
}

export function WishlistLoading() {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.loading} accessibilityElementsHidden>
      {[0, 1, 2].map((i) => (
        <View key={i} style={styles.card}>
          <Skeleton width="60%" height={16} />
          <Skeleton width="35%" height={12} style={styles.skeletonGap} />
          <Skeleton height={6} style={styles.skeletonGap} />
        </View>
      ))}
    </View>
  );
}

/* ─────────────────────────── Add form ─────────────────────────── */

export interface WishlistAddFormProps {
  baseCurrency: string;
  onSubmit: (dto: CreateWishlistItemDto) => Promise<boolean>;
  onCancel?: () => void;
}

type WaitChoice = number | 'custom';

/**
 * Name, price, currency and the wait (24 h / 7 days / 30 days / custom days).
 * Validation mirrors the API DTO: name ≤ 200, price > 0 with ≤ 2 decimals,
 * waitHours 1..8760.
 */
export function WishlistAddForm({ baseCurrency, onSubmit, onCancel }: WishlistAddFormProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [name, setName] = useState('');
  const [priceText, setPriceText] = useState('');
  const [currency, setCurrency] = useState(baseCurrency);
  const [wait, setWait] = useState<WaitChoice>(168);
  const [customDays, setCustomDays] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  // The user's own currency first, then the rest in the usual order.
  const currencies = useMemo(() => {
    const codes = SUPPORTED_CURRENCIES.map((c) => c.code as string);
    return [baseCurrency, ...codes.filter((c) => c !== baseCurrency)];
  }, [baseCurrency]);

  const trimmedName = name.trim();
  const price = parsePrice(priceText);
  const days = wait === 'custom' ? parseCustomDays(customDays) : null;
  const waitHours = wait === 'custom' ? (days !== null ? days * 24 : null) : wait;
  const nameError = submitted && trimmedName.length === 0 ? t('wishlist.nameRequired') : null;
  const priceError = submitted && price === null ? t('wishlist.priceInvalid') : null;
  const waitError = submitted && waitHours === null ? t('wishlist.customDaysInvalid') : null;

  const submit = async () => {
    setSubmitted(true);
    if (!trimmedName || price === null || waitHours === null || saving) return;
    setSaving(true);
    const ok = await onSubmit({ name: trimmedName.slice(0, 200), price, currency, waitHours });
    setSaving(false);
    if (ok) {
      setName('');
      setPriceText('');
      setCustomDays('');
      setSubmitted(false);
      onCancel?.();
    }
  };

  return (
    <View style={styles.form}>
      <Text style={styles.fieldLabel}>{t('wishlist.nameLabel')}</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t('wishlist.namePlaceholder')}
        placeholderTextColor={theme.colors.textTertiary}
        maxLength={200}
        style={[styles.input, nameError && styles.inputError]}
        accessibilityLabel={t('wishlist.nameLabel')}
      />
      {nameError && <Text style={styles.errorText}>{nameError}</Text>}

      <Text style={styles.fieldLabel}>{t('wishlist.priceLabel')}</Text>
      <TextInput
        value={priceText}
        onChangeText={setPriceText}
        placeholder="0.00"
        placeholderTextColor={theme.colors.textTertiary}
        keyboardType="decimal-pad"
        style={[styles.input, priceError && styles.inputError]}
        accessibilityLabel={t('wishlist.priceLabel')}
      />
      {priceError && <Text style={styles.errorText}>{priceError}</Text>}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {currencies.map((code) => (
          <Chip key={code} label={code} selected={code === currency} onPress={() => setCurrency(code)} />
        ))}
      </ScrollView>

      <Text style={styles.fieldLabel}>{t('wishlist.waitLabel')}</Text>
      <View style={styles.chipsWrap}>
        {WAIT_PRESETS.map((p) => (
          <Chip key={p.hours} label={t(p.labelKey)} selected={wait === p.hours} onPress={() => setWait(p.hours)} />
        ))}
        <Chip label={t('wishlist.waitCustom')} selected={wait === 'custom'} onPress={() => setWait('custom')} />
      </View>
      {wait === 'custom' && (
        <View style={styles.customRow}>
          <TextInput
            value={customDays}
            onChangeText={setCustomDays}
            placeholder="14"
            placeholderTextColor={theme.colors.textTertiary}
            keyboardType="number-pad"
            maxLength={3}
            style={[styles.input, styles.customInput, waitError && styles.inputError]}
            accessibilityLabel={t('wishlist.customDaysLabel')}
          />
          <Text style={styles.customSuffix}>{t('wishlist.customDaysLabel')}</Text>
        </View>
      )}
      {waitError && <Text style={styles.errorText}>{waitError}</Text>}

      <Text style={styles.hint}>{t('wishlist.waitHint')}</Text>

      <View style={styles.formActions}>
        {onCancel && <Button label={t('common.cancel')} onPress={onCancel} variant="ghost" size="sm" />}
        <Button label={t('wishlist.startWait')} onPress={() => void submit()} loading={saving} size="sm" icon="hourglass-outline" />
      </View>
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const styles = useStyles(createStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[4],
    gap: theme.spacing[2],
    ...theme.shadows.sm,
  },
  cardDense: { padding: theme.spacing[3] },
  headRow: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: theme.spacing[3] },
  headText: { flex: 1, minWidth: 0 },
  name: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  meta: { ...theme.textStyles.caption, color: theme.colors.textSecondary, marginTop: theme.spacing[0.5] },
  price: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums' as const],
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.progressTrack,
    overflow: 'hidden' as const,
  },
  fill: { height: 6, borderRadius: 3, backgroundColor: theme.colors.primary },
  readyPrompt: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
  verdictRow: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: theme.spacing[1.5] },
  verdict: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary, flex: 1 },
  link: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[1], alignSelf: 'flex-start' as const },
  linkText: { ...theme.textStyles.bodySmMedium, color: theme.colors.textLink },
  actions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[1],
  },
  spacer: { flex: 1 },
  iconButton: { padding: theme.spacing[1.5] },
  sectionTitle: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[2],
  },
  savedTitleRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  savedTitle: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  savedAmount: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    fontVariant: ['tabular-nums' as const],
  },
  savedNote: { ...theme.textStyles.caption, color: theme.colors.textSecondary },
  loading: { gap: theme.spacing[3] },
  skeletonGap: { marginTop: theme.spacing[2] },
  form: { gap: theme.spacing[2] },
  fieldLabel: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary, marginTop: theme.spacing[1] },
  input: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2.5],
  },
  inputError: { borderColor: theme.colors.danger },
  errorText: { ...theme.textStyles.caption, color: theme.colors.danger },
  chips: { gap: theme.spacing[2], paddingVertical: theme.spacing[1] },
  chipsWrap: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: theme.spacing[2] },
  chip: {
    borderRadius: theme.borderRadius.full,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1.5],
    minHeight: 36,
    justifyContent: 'center' as const,
  },
  chipSelected: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  chipText: { ...theme.textStyles.bodySmMedium, color: theme.colors.textPrimary },
  chipTextSelected: { color: theme.colors.textInverse },
  customRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: theme.spacing[2] },
  customInput: { width: 80 },
  customSuffix: { ...theme.textStyles.bodySm, color: theme.colors.textSecondary },
  hint: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
  formActions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[2],
  },
});
