import React from 'react';
import { Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/shared/Skeleton';
import type { SectionState } from '@/features/plan/planSections';
import { useTheme, useStyles, type Theme } from '@/theme';

export interface PlanSectionProps {
  title: string;
  state: SectionState;
  /** Shown with "+" when the section is empty (never hidden: the new user sees it exists). */
  emptyText?: string;
  /** "+" — omitted for a viewer and for sections with nothing to create. */
  onAdd?: () => void;
  addLabel?: string;
  onSeeAll: () => void;
  onRetry: () => void;
  /** How many skeleton rows stand in for the content while it loads. */
  skeletonRows?: number;
  /** Extra card style, layered over the default (the desktop board's bordered card). */
  style?: StyleProp<ViewStyle>;
  /**
   * A context hint drawn after the body — only once the section answered (`rows` or `empty`),
   * never over a skeleton or a retry row.
   */
  hint?: React.ReactNode;
  /** Draws a small dot beside the title (something waits for the user). A dot, never a count. */
  attention?: boolean;
  /** The dot's screen-reader label: words only, never a count (it replaces a badge a reader could read). */
  attentionLabel?: string;
  children?: React.ReactNode;
}

/**
 * One Plan section: a header (title, "+", "See all"), then a body by state — skeleton while the
 * store has not answered for this account, a retry row after a failed load, a one-line invitation
 * when empty, otherwise the rows. Never "empty" before the load answered (readiness rule).
 */
export function PlanSection({
  title,
  state,
  emptyText,
  onAdd,
  addLabel,
  onSeeAll,
  onRetry,
  skeletonRows = 2,
  style,
  hint,
  attention = false,
  attentionLabel,
  children,
}: PlanSectionProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  let body: React.ReactNode;
  if (state === 'loading') {
    body = (
      <View style={styles.skeletons}>
        {Array.from({ length: skeletonRows }, (_, i) => (
          <Skeleton key={i} height={14} width={i % 2 === 0 ? '100%' : '70%'} radius={theme.borderRadius.sm} />
        ))}
      </View>
    );
  } else if (state === 'error') {
    body = (
      <TouchableOpacity style={styles.inlineRow} onPress={onRetry} accessibilityRole="button" activeOpacity={0.7}>
        <Ionicons name="refresh-outline" size={16} color={theme.colors.textSecondary} />
        <Text style={styles.retryText}>{t('plan.retry')}</Text>
      </TouchableOpacity>
    );
  } else if (state === 'empty') {
    body = (
      <TouchableOpacity
        style={styles.inlineRow}
        onPress={onAdd}
        disabled={!onAdd}
        activeOpacity={onAdd ? 0.7 : 1}
        accessibilityRole={onAdd ? 'button' : 'text'}
      >
        <Text style={styles.emptyText}>{emptyText}</Text>
        {onAdd && <Ionicons name="add-circle-outline" size={18} color={theme.colors.textLink} />}
      </TouchableOpacity>
    );
  } else {
    body = children;
  }

  return (
    <View style={[styles.card, style]}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          {attention && (
            <View
              style={styles.attentionDot}
              testID="plan-section-attention"
              accessible={!!attentionLabel}
              accessibilityLabel={attentionLabel}
            />
          )}
        </View>
        {onAdd && (
          <TouchableOpacity
            onPress={onAdd}
            style={styles.addButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={addLabel ?? title}
          >
            <Ionicons name="add" size={18} color={theme.colors.primary} />
          </TouchableOpacity>
        )}
        <TouchableOpacity onPress={onSeeAll} style={styles.seeAll} hitSlop={8} accessibilityRole="link">
          <Text style={styles.seeAllText}>{t('plan.seeAll')}</Text>
          <Ionicons name="chevron-forward" size={14} color={theme.colors.textLink} />
        </TouchableOpacity>
      </View>
      {body}
      {(state === 'rows' || state === 'empty') && hint ? hint : null}
    </View>
  );
}

export interface PlanRowProps {
  title: string;
  /** Right-aligned figure (amount, "spent / limit"). */
  value?: string;
  /** Second line, left. */
  caption?: string;
  captionTone?: 'default' | 'danger' | 'warning';
  /** 0..100+, draws a bar under the row. */
  percent?: number;
  onPress: () => void;
}

/** A compact, tappable summary row shared by the sections. */
export function PlanRow({ title, value, caption, captionTone = 'default', percent, onPress }: PlanRowProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const captionColor =
    captionTone === 'danger' ? theme.colors.danger : captionTone === 'warning' ? theme.colors.warning : theme.colors.textSecondary;
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7} accessibilityRole="button">
      <View style={styles.rowLine}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {value ? (
          <Text style={styles.rowValue} numberOfLines={1}>
            {value}
          </Text>
        ) : null}
      </View>
      {caption ? <Text style={[styles.rowCaption, { color: captionColor }]}>{caption}</Text> : null}
      {percent !== undefined && <PlanProgress percent={percent} />}
    </TouchableOpacity>
  );
}

/** A thin progress bar: primary, warning above 80%, danger above 100% (as on All budgets). */
export function PlanProgress({ percent }: { percent: number }) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const color = percent > 100 ? theme.colors.danger : percent > 80 ? theme.colors.warning : theme.colors.primary;
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.max(0, Math.min(percent, 100))}%`, backgroundColor: color }]} />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    gap: theme.spacing[2],
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  titleWrap: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
  },
  title: {
    ...theme.textStyles.bodyLargeSemiBold,
    color: theme.colors.textPrimary,
    flexShrink: 1,
  },
  attentionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    // The colour of the Settings row badge this dot replaces.
    backgroundColor: theme.colors.primary,
  },
  addButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: theme.colors.primaryLight,
  },
  seeAll: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[0.5],
  },
  seeAllText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textLink,
  },
  skeletons: { gap: theme.spacing[2], paddingVertical: theme.spacing[1] },
  inlineRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1.5],
    paddingVertical: theme.spacing[1],
  },
  retryText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
  },
  emptyText: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    flexShrink: 1,
  },
  row: { paddingVertical: theme.spacing[1], gap: theme.spacing[1] },
  rowLine: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  rowTitle: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  rowValue: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
  },
  rowCaption: {
    ...theme.textStyles.caption,
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.progressTrack,
    overflow: 'hidden' as const,
  },
  fill: { height: 6, borderRadius: 3 },
});
