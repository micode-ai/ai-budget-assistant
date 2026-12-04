import React from 'react';
import { RefreshControl, ScrollView } from 'react-native';
import type { PlanScreenData } from '@/features/plan/usePlanScreenData';
import { useTheme, useStyles, type Theme } from '@/theme';
import { PlanSectionCard } from './PlanSectionCard';
import { PlanToolsRow } from './sections/PlanToolsRow';

/**
 * The phone (and narrow web) Plan tab: one scrolling column of short sections, then the tools.
 * Presentational — `data` comes from `PlanView`, above the width split.
 */
export function PlanMobile({ data }: { data: PlanScreenData }) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={data.refreshing}
          onRefresh={data.onRefresh}
          tintColor={theme.colors.primary}
          colors={[theme.colors.primary]}
        />
      }
    >
      {data.sections.map((id) => (
        <PlanSectionCard key={id} id={id} data={data} />
      ))}
      <PlanToolsRow tools={data.tools} currentAccountId={data.currentAccountId} />
    </ScrollView>
  );
}

const createStyles = (theme: Theme) => ({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  content: { padding: theme.spacing[4], gap: theme.spacing[3], paddingBottom: theme.spacing[8] },
});
