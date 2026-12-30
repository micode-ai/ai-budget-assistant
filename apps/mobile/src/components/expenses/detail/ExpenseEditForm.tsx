import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { Currency, Expense } from '@budget/shared-types';
import { CategoryPickerField } from '@/components/categories/CategoryPickerField';
import { TagPicker } from '@/components/TagPicker';
import { RecurringExpenseFields } from '@/components/expenses/RecurringExpenseFields';
import {
  AddMoreCard,
  AmountCard,
  FormCard,
  LocationCard,
  MainRowsCard,
} from '@/components/expenses/form/FormParts';
import type { ExpenseChildSelection } from '@/hooks/useExpenseChildSelection';
import type { PetCostDraft } from '@/hooks/usePetCostDraft';
import type { RecurringExpenseFieldsState } from '@/hooks/useRecurringExpenseFields';
import type { UtilityReadingDraft } from '@/hooks/useUtilityReadingDraft';
import type { VehicleCostDraft } from '@/hooks/useVehicleCostDraft';
import { useStyles, type Theme } from '@/theme';
import { ConcernsBlock } from './ConcernsBlock';
import { UtilityReadingFields } from './CostFields';

export type EditLocation = NonNullable<Expense['location']> | null;

interface Props {
  expense: Expense;
  /** A group's share row: amount, currency and date follow the group and are read-only. */
  mirrorOwned: boolean;
  amount: string;
  onAmountChange: (v: string) => void;
  currencyCode: Currency;
  onCurrencyChange: (v: Currency) => void;
  description: string;
  onDescriptionChange: (v: string) => void;
  merchant: string;
  onMerchantChange: (v: string) => void;
  date: Date;
  onDateChange: (v: Date) => void;
  categoryId: string;
  onCategoryChange: (v: string) => void;
  projectId: string | null;
  onProjectChange: (v: string | null) => void;
  tagIds: string[];
  onTagsChange: (v: string[]) => void;
  location: EditLocation;
  onLocationChange: (v: EditLocation) => void;
  childSelection: ExpenseChildSelection;
  pet: PetCostDraft;
  car: VehicleCostDraft;
  reading: UtilityReadingDraft;
  recurring: RecurringExpenseFieldsState;
  canRepeat: boolean;
  /** Reveals the host's documents card. Absent = already shown, or not offered. */
  onAddDocument?: () => void;
  /** The trip split picker, on trip accounts. */
  tripSplit?: ReactNode;
}

/**
 * The expense edit form (ABA-1081), hosted by `ExpenseDetailsCard` on the phone screen and in the
 * desktop dialog: the amount, one card of plain rows, one "Concerns" block, and an "Add" row for
 * whatever this expense does not have yet. Purely a view over the card's drafts — nothing in it
 * writes, so the form's Cancel undoes all of it. (Documents are the exception: a file uploads when
 * it is picked, and the card asks before deleting one.)
 */
export function ExpenseEditForm(props: Props) {
  const { expense, mirrorOwned, location, reading, recurring } = props;
  const { t } = useTranslation();
  const styles = useStyles(createStyles);
  const [pickingPlace, setPickingPlace] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const showTags = tagsOpen || props.tagIds.length > 0;

  return (
    <View style={styles.form}>
      <AmountCard
        amount={props.amount}
        onAmountChange={props.onAmountChange}
        currencyCode={props.currencyCode}
        onCurrencyChange={props.onCurrencyChange}
        readOnlyText={
          mirrorOwned
            ? `${formatCurrency(expense.amount, expense.currencyCode)} · ${t('groupBudget.followsGroup')}`
            : undefined
        }
      />

      {props.tripSplit && <FormCard>{props.tripSplit}</FormCard>}

      <MainRowsCard
        description={props.description}
        onDescriptionChange={props.onDescriptionChange}
        descriptionPlaceholder={t('expenseDetail.noDescription')}
        merchant={props.merchant}
        onMerchantChange={props.onMerchantChange}
        date={props.date}
        onDateChange={props.onDateChange}
        dateReadOnly={mirrorOwned}
      >
        <CategoryPickerField
          asRow
          type="expense"
          label={t('expenseDetail.category')}
          value={props.categoryId}
          onChange={props.onCategoryChange}
          allowCreate={false}
        />
      </MainRowsCard>

      <ConcernsBlock
        childSelection={props.childSelection}
        pet={props.pet}
        car={props.car}
        projectId={props.projectId}
        onProjectChange={props.onProjectChange}
      />

      {showTags && (
        <FormCard
          title={t('tags.title')}
          onRemove={() => {
            props.onTagsChange([]);
            setTagsOpen(false);
          }}
        >
          <TagPicker
            selectedTagIds={props.tagIds}
            onTagsChange={(ids) => {
              // Taking the last tag off must not close the picker under the pointer.
              setTagsOpen(true);
              props.onTagsChange(ids);
            }}
            description={props.description}
          />
        </FormCard>
      )}

      <LocationCard
        location={location}
        onChange={props.onLocationChange}
        pickerOpen={pickingPlace}
        setPickerOpen={setPickingPlace}
      />

      {reading.isOpen && (
        <FormCard title={t('utilities.reading.title')} onRemove={() => reading.setOpen(false)}>
          <UtilityReadingFields draft={reading} currencyCode={props.currencyCode} />
        </FormCard>
      )}

      {props.canRepeat && recurring.isRecurring && (
        <FormCard>
          <RecurringExpenseFields {...recurring} firstDate={props.date} />
        </FormCard>
      )}

      <AddMoreCard
        chips={[
          !showTags && {
            key: 'tags',
            icon: 'pricetag-outline',
            label: t('tags.title'),
            onPress: () => setTagsOpen(true),
          },
          !location && {
            key: 'location',
            icon: 'location-outline',
            label: t('location.title'),
            onPress: () => setPickingPlace(true),
          },
          !reading.isOpen &&
            reading.status === 'ready' && {
              key: 'reading',
              icon: 'flash-outline',
              label: t('utilities.consumption'),
              onPress: () => reading.setOpen(true),
            },
          props.canRepeat &&
            !recurring.isRecurring && {
              key: 'repeat',
              icon: 'repeat-outline',
              label: t('recurring.repeat'),
              onPress: () => recurring.setIsRecurring(true),
            },
          props.onAddDocument && {
            key: 'documents',
            icon: 'document-attach-outline',
            label: t('expenseDocuments.title'),
            onPress: props.onAddDocument,
          },
        ]}
      />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  form: { gap: theme.spacing[3.5], marginBottom: theme.spacing[4] },
});
