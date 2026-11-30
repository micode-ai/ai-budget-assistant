import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Image, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { router } from 'expo-router';
import { useTheme, useStyles } from '@/theme';
import { api } from '@/services/api';
import { getIntlLocale } from '@/i18n';
import { materializeReceipt, releaseReceipt } from '@/features/receipt/receiptImageCache';
import { createSharedResultStyles } from './sharedResultStyles';
import { usePdfPages } from '@/components/receipt/pdf/usePdfPages';

const THUMB_HEIGHT = 180;

/** `YYYY-MM-DD` read as a calendar day — never through `new Date(string)`, which is UTC. */
function formatDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(y, m - 1, d).toLocaleDateString(getIntlLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * The result of `show_receipt` in the in-app chat: the receipt's first photo
 * plus merchant, date and amount; a tap opens the expense, whose receipt
 * section shows every part full-screen. `expenseId` is the SERVER id — the
 * expense route resolves it, like `ExpensesResult`'s rows.
 *
 * The thumbnail is fetched straight from `GET /expenses/:id/receipt-image`,
 * NOT through `expenseStore.loadReceiptImage`: that helper writes the image
 * back to SQLite keyed by the id it was given and marks the row pending,
 * which with a server id would touch the wrong row (or none). It is
 * materialized to a file on native (receipt-image-memory rule) and released
 * on unmount. Offline or a failed read shows the icon, never an error.
 */
export function ReceiptResult({ data, desktop }: { data: Record<string, unknown>; desktop: boolean }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createSharedResultStyles);

  const found = data.found === true;
  const expenseId = typeof data.expenseId === 'string' ? data.expenseId : '';
  const isPdf = data.isPdf === true;
  const [uri, setUri] = useState<string | null>(null);

  useEffect(() => {
    if (!found || !expenseId || isPdf) return;
    let cancelled = false;
    let made: string | null = null;
    (async () => {
      try {
        const res = await api.getReceiptImage(expenseId);
        if (cancelled || !res?.imageBase64) return;
        made = (await materializeReceipt(`chat-${expenseId}`, res.imageBase64, res.mimeType || 'image/jpeg')).uri;
        if (cancelled) {
          void releaseReceipt(made);
          return;
        }
        setUri(made);
      } catch (e) {
        console.warn('[ReceiptResult] receipt thumbnail unavailable:', e);
      }
    })();
    return () => {
      cancelled = true;
      if (made) void releaseReceipt(made);
    };
  }, [found, expenseId, isPdf]);

  // A PDF receipt: its first page, rendered by pdf.js (`usePdfPages`).
  const pdf = usePdfPages({
    key: `chat-${expenseId}`,
    enabled: found && !!expenseId && isPdf,
    load: async () => (await api.getReceiptImage(expenseId))?.imageBase64 ?? null,
    maxPages: 1,
    width: 700,
  });
  const shownUri = isPdf ? pdf.uris[0] ?? null : uri;

  // Not found / encrypted: the assistant's text already says why.
  if (!found || !expenseId) return null;

  const merchant = (data.merchant as string | null) || (data.description as string | null) || '';
  const amount = data.amount != null ? Number(data.amount) : null;
  const currencyCode = data.currencyCode ? String(data.currencyCode) : '';
  const day = typeof data.date === 'string' ? formatDay(data.date) : '';
  const partCount = Number(data.partCount ?? 1);
  const open = () => router.push(`/expense/${expenseId}` as any);

  return (
    <View style={[styles.card, desktop && local.desktopCard]}>
      <View style={styles.header}>
        <Ionicons name="receipt-outline" size={18} color={theme.colors.primary} />
        <Text style={styles.headerText}>{t('chat.actionShowReceipt')}</Text>
      </View>
      <TouchableOpacity onPress={open} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={t('chat.openReceiptExpense')}>
        {pdf.renderer}
        {shownUri ? (
          <Image
            source={{ uri: shownUri }}
            style={[local.thumb, { borderRadius: theme.borderRadius.md, backgroundColor: theme.colors.surfaceSecondary }]}
            resizeMode="contain"
          />
        ) : (
          <View style={[local.thumb, local.placeholder, { borderRadius: theme.borderRadius.md, backgroundColor: theme.colors.background }]}>
            <Ionicons name={isPdf ? 'document-text-outline' : 'image-outline'} size={36} color={theme.colors.textTertiary} />
            {isPdf && pdf.state === 'rendering' ? null : isPdf ? <Text style={styles.errorText}>{t('chat.receiptPdf')}</Text> : null}
          </View>
        )}
      </TouchableOpacity>
      <View style={[styles.listItem, local.metaRow]}>
        <View style={local.metaText}>
          {merchant ? <Text style={styles.listItemText} numberOfLines={1}>{merchant}</Text> : null}
          <Text style={styles.errorText} numberOfLines={1}>
            {[day, partCount > 1 ? t('chat.receiptPartsCount', { count: partCount }) : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {amount != null ? (
          <Text style={[styles.listItemAmount, desktop && styles.listItemAmountDesktop]}>
            {amount.toFixed(2)} {currencyCode}
          </Text>
        ) : null}
      </View>
      <View style={local.linksRow}>
        <TouchableOpacity style={local.link} onPress={() => router.push('/receipts' as any)} accessibilityRole="button">
          <Ionicons name="albums-outline" size={16} color={theme.colors.textSecondary} />
          <Text style={[styles.headerText, { color: theme.colors.textSecondary }]}>{t('chat.allReceipts')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={local.link} onPress={open} accessibilityRole="button">
          <Text style={[styles.headerText, { color: theme.colors.primary }]}>{t('chat.openReceiptExpense')}</Text>
          <Ionicons name="chevron-forward" size={16} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const local = StyleSheet.create({
  desktopCard: { maxWidth: 420 },
  thumb: { width: '100%', height: THUMB_HEIGHT },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  metaRow: { marginTop: 8 },
  metaText: { flex: 1, minWidth: 0 },
  linksRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
});
