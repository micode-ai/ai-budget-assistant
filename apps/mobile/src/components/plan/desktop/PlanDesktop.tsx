import React from 'react';
import { ScrollView, View } from 'react-native';
import type { PlanScreenData } from '@/features/plan/usePlanScreenData';
import { CONTENT_MAX_WIDTH } from '@/components/webLayout.constants';
import { useStyles, type Theme } from '@/theme';
import { PlanSectionCard } from '../PlanSectionCard';
import { PlanToolsRow } from '../sections/PlanToolsRow';
import { splitPlanColumns } from './planDesktopColumns';

/**
 * The Plan tab at >= 1024: the same sections as the phone, as a two-column board (see
 * `splitPlanColumns` — alternate by index, so budgets and goals sit side by side), with the tools
 * row full width under it. One page scroll, centred at `CONTENT_MAX_WIDTH` like the wishlist.
 *
 * Presentational: `data` comes from `PlanView.web.tsx`, which calls `usePlanScreenData` once above
 * the width split. Each card is `PlanSectionCard` — the phone's own section, with the desktop
 * dashboard's bordered card style layered on. Pull-to-refresh is dropped with no substitute, as on
 * the desktop dashboard and budgets; a failed section keeps its own retry row. No shortcuts.
 */
export function PlanDesktop({ data }: { data: PlanScreenData }) {
  const styles = useStyles(createStyles);
  const columns = splitPlanColumns(data.sections);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.page}>
      <View style={styles.board}>
        {columns.map((column, i) => (
          <View key={i} style={styles.column}>
            {column.map((id) => (
              <PlanSectionCard key={id} id={id} data={data} style={styles.card} />
            ))}
          </View>
        ))}
      </View>
      <PlanToolsRow tools={data.tools} currentAccountId={data.currentAccountId} style={styles.card} />
    </ScrollView>
  );
}

const createStyles = (theme: Theme) => ({
  // Paints its own ground: a transparent tree shows React Navigation's light default through it.
  scroll: { flex: 1, backgroundColor: theme.colors.background },
  page: {
    padding: theme.spacing[6],
    paddingBottom: theme.spacing[8],
    gap: theme.spacing[5],
    width: '100%' as const,
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center' as const,
  },
  board: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: theme.spacing[5] },
  // Equal halves; `minWidth: 0` keeps a long row from pushing a column past its share.
  column: { flex: 1, minWidth: 0, gap: theme.spacing[5] },
  // The desktop dashboard's rail card (`DashboardRail`'s `quickCard`).
  card: {
    borderRadius: theme.borderRadius.xl,
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
  },
});
