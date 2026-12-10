import { useEffect, useRef, useState } from 'react';
import { Pressable, Text } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { formatSelectionTotal, type SelectionTotal } from '@/features/expenses/selectionTotal';

interface Props {
  total: SelectionTotal;
  baseCurrency: string;
}

/** The selection's combined spend; a tap copies the figure. */
export function SelectionTotalChip({ total, baseCurrency }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  if (total.spent === 0 && !total.approximate) return null;
  const { label, copyText } = formatSelectionTotal(total, baseCurrency);

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(copyText);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.warn('[selection-total] copy failed:', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Pressable onPress={copy} accessibilityRole="button" accessibilityLabel={t('expenses.bulkTotalCopy')}>
      <Text style={[styles.text, { color: copied ? theme.colors.success : theme.colors.textPrimary }]}>
        {copied ? t('expenses.bulkTotalCopied') : label}
      </Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) => ({
  text: {
    ...theme.textStyles.bodySmMedium,
    fontVariant: ['tabular-nums' as const],
  },
});
