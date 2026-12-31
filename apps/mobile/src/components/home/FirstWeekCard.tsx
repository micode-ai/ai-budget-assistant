import { useState } from 'react';
import { View, Text, TouchableOpacity, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { CHECKLIST_CELL_MAX_WIDTH } from '@/components/webLayout.constants';
import { CHECKLIST_BAND_CELL_BASIS } from '@/features/onboarding/firstRunLayout';
import { Skeleton } from '@/components/shared/Skeleton';
import type { FirstWeekCardState, StepView } from '@/features/firstWeek/firstWeekCard';
import { FIRST_WEEK_STEPS, type FirstWeekOpenId } from '@/features/firstWeek/firstWeekSteps';

interface FirstWeekCardProps {
  state: FirstWeekCardState;
  /** Draw the "invite your partner" line; it is not a step and has no tick. */
  partner: boolean;
  onOpenStep: (id: FirstWeekOpenId) => void;
  onDismiss: () => void;
  /** `'card'` is a vertical list; `'band'` lays the steps across a full-width strip (desktop first-run). */
  layout?: 'card' | 'band';
}

const LABEL_KEY = new Map(FIRST_WEEK_STEPS.map((s) => [s.id, s.labelKey]));

/**
 * The first-week checklist, purely presentational: the hook decides the state and whether to render.
 *
 * Design rules carried over from the setup checklist it replaces:
 * - No chevron in either variant (a list-row idiom that advertises navigation); the whole row is
 *   the target.
 * - Band cells wrap three to a row (`CHECKLIST_BAND_CELL_BASIS`), each capped at a max width and
 *   left-packed — six steps no longer fit the old one-row band at the narrowest band width.
 * - The tick is the fixed semantic `success` colour, not the accent.
 * - No counter ("2 of 6"): the ticks are the progress.
 * A done step is a tick and muted text, not pressable; a step whose data has not answered yet is a
 * skeleton, never drawn as open.
 */
export function FirstWeekCard({ state, partner, onOpenStep, onDismiss, layout = 'card' }: FirstWeekCardProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  if (state.kind === 'hidden') return null;
  const band = layout === 'band';

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {t('firstWeek.title')}
        </Text>
        <TouchableOpacity
          onPress={onDismiss}
          style={styles.dismiss}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('firstWeek.dismiss')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="close" size={18} color={theme.colors.textTertiary} />
        </TouchableOpacity>
      </View>

      {state.kind === 'allSet' ? (
        <Text style={styles.allSet}>{t('firstWeek.allSet')}</Text>
      ) : (
        <View style={band ? styles.bandRow : styles.rows}>
          {state.steps.map((step) => (
            <FirstWeekRow key={step.id} step={step} band={band} onOpen={onOpenStep} />
          ))}
        </View>
      )}
      {partner ? (
        <View style={styles.partner}>
          <Pressable
            onPress={() => onOpenStep('partner')}
            accessibilityRole="button"
            accessibilityLabel={t('firstWeek.partner')}
            style={styles.row}
          >
            <Ionicons name="person-add-outline" size={22} color={theme.colors.primary} />
            <Text style={styles.rowTitle}>{t('firstWeek.partner')}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function FirstWeekRow({
  step,
  band,
  onOpen,
}: {
  step: StepView;
  band: boolean;
  onOpen: (id: FirstWeekOpenId) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [hovered, setHovered] = useState(false);
  const label = t(LABEL_KEY.get(step.id) ?? '');

  if (step.status === 'undecided') {
    return (
      // One accessible element with a spoken label, so a screen reader announces "Loading" rather
      // than skipping an unlabelled busy box (the skeleton bars draw no text).
      <View
        style={[styles.row, band ? styles.bandCell : null]}
        accessible
        accessibilityLabel={t('common.loading')}
        accessibilityState={{ busy: true }}
      >
        <Skeleton width={22} height={22} radius={11} />
        <Skeleton width="60%" height={14} />
      </View>
    );
  }

  if (step.status === 'done') {
    return (
      <View
        style={[styles.row, band ? styles.bandCell : null]}
        accessible
        // `checked` is only valid on a checkbox-like role (web emits aria-checked from it).
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked: true }}
      >
        <Ionicons name="checkmark-circle" size={22} color={theme.colors.success} />
        <Text style={[styles.rowTitle, styles.rowTitleDone]} numberOfLines={band ? 2 : 1}>
          {label}
        </Text>
      </View>
    );
  }

  return (
    <Pressable
      onPress={() => onOpen(step.id)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[styles.row, band ? styles.bandCell : null, hovered ? styles.rowHovered : null]}
    >
      <Ionicons name="ellipse-outline" size={22} color={theme.colors.textTertiary} />
      <Text style={styles.rowTitle} numberOfLines={band ? 2 : 1}>
        {label}
      </Text>
    </Pressable>
  );
}

const createStyles = (theme: Theme) => ({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[4],
    gap: theme.spacing[2],
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: theme.spacing[2],
  },
  title: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  dismiss: {
    padding: theme.spacing[1],
  },
  allSet: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textSecondary,
  },
  rows: {
    gap: theme.spacing[1],
  },
  bandRow: {
    flexDirection: 'row' as const,
    alignItems: 'stretch' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[5],
  },
  bandCell: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: CHECKLIST_BAND_CELL_BASIS,
    minWidth: 0,
    maxWidth: CHECKLIST_CELL_MAX_WIDTH,
    paddingVertical: theme.spacing[3],
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[2],
    borderRadius: theme.borderRadius.lg,
  },
  partner: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
    paddingTop: theme.spacing[2],
  },
  rowHovered: {
    backgroundColor: theme.colors.surfaceSecondary,
  },
  rowTitle: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textPrimary,
    flex: 1,
    minWidth: 0,
  },
  rowTitleDone: {
    color: theme.colors.textSecondary,
  },
});
