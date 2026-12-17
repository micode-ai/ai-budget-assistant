import { View, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles } from '@/theme';
import { HeaderCheckbox, SortButton } from './tableControls';
import { createStyles } from './tableStyles';
import type { SortKey, SortDir } from './tableTypes';

interface Props {
  canEdit: boolean;
  headerState: 'checked' | 'unchecked' | 'indeterminate';
  onHeaderToggle: () => void;
  sortKey: SortKey;
  sortDir: SortDir;
  onToggleSort: (key: SortKey) => void;
}

/** Sticky column-label row: header checkbox, sortable Date/Amount, plain others. */
export function TransactionTableHeader({ canEdit, headerState, onHeaderToggle, sortKey, sortDir, onToggleSort }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  return (
    <View style={styles.headerRow}>
      {canEdit && (
        <View style={[styles.cellCheckbox, styles.alignCenter]}>
          <HeaderCheckbox
            state={headerState}
            onPress={onHeaderToggle}
            theme={theme}
            accessibilityLabel={t(
              headerState === 'checked' ? 'expensesDesktop.clearSelection' : 'expensesDesktop.selectAllRows'
            )}
          />
        </View>
      )}
      <View style={styles.cellDate}>
        <SortButton
          label={t('expensesDesktop.colDate')}
          active={sortKey === 'date'}
          direction={sortDir}
          onPress={() => onToggleSort('date')}
          theme={theme}
        />
      </View>
      <View style={styles.cellDescription}>
        <Text style={styles.headerText}>{t('expensesDesktop.colDescription')}</Text>
      </View>
      <View style={styles.cellCategory}>
        <Text style={styles.headerText}>{t('expensesDesktop.colCategory')}</Text>
      </View>
      <View style={styles.cellAccount}>
        <Text style={styles.headerText}>{t('expensesDesktop.colAccount')}</Text>
      </View>
      <View style={[styles.cellAmount, styles.alignEnd]}>
        <SortButton
          label={t('expensesDesktop.colAmount')}
          active={sortKey === 'amount'}
          direction={sortDir}
          onPress={() => onToggleSort('amount')}
          theme={theme}
          align="right"
        />
      </View>
      {canEdit && <View style={styles.cellMenu} />}
    </View>
  );
}
