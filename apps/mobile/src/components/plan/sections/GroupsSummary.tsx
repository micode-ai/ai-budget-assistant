import React from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { GroupRow } from '@/features/plan/planSummaries';
import { PlanRow } from '../PlanSection';

/**
 * Up to three active groups with my balance in each, in the group's currency: owed to me, I owe,
 * or settled — the group screen's own hero wording (`groups.hero*`).
 */
export function GroupsSummary({ groups }: { groups: GroupRow[] }) {
  const { t } = useTranslation();
  return (
    <>
      {groups.map((group) => {
        const balance = group.balance ?? 0;
        const settled = Math.abs(balance) < 0.005;
        const caption = settled ? t('groups.heroSettled') : balance > 0 ? t('groups.heroOwed') : t('groups.heroOwe');
        return (
          <PlanRow
            key={group.id}
            title={group.emoji ? `${group.emoji} ${group.name}` : group.name}
            value={settled ? undefined : formatCurrency(Math.abs(balance), group.currencyCode)}
            caption={caption}
            captionTone={!settled && balance < 0 ? 'danger' : 'default'}
            onPress={() => router.push(`/groups/${encodeURIComponent(group.id)}` as never)}
          />
        );
      })}
    </>
  );
}
