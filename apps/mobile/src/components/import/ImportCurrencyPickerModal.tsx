import React from 'react';
import { View, Text, TouchableOpacity, FlatList, Modal } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import { useTheme, useStyles, type Theme } from '@/theme';
import { fontFamilies } from '@/theme/typography';

interface Props {
  visible: boolean;
  /** Currency currently in effect (override, else the AI-assumed one). */
  currentCode: string | undefined;
  onSelect: (code: string) => void;
  onClose: () => void;
}

/** Bottom sheet to correct an AI-assumed statement currency. */
export default function ImportCurrencyPickerModal({ visible, currentCode, onSelect, onClose }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 24) + 16 }]}>
          <View style={styles.handle} />
          <Text style={styles.modalTitle}>{t('bankImport.aiCurrencyFix')}</Text>
          <FlatList
            data={SUPPORTED_CURRENCIES}
            keyExtractor={(c) => c.code}
            style={styles.currencyList}
            renderItem={({ item: currency }) => {
              const isSelected = currentCode === currency.code;
              return (
                <TouchableOpacity
                  style={[styles.currencyItem, isSelected && styles.currencyItemSelected]}
                  onPress={() => onSelect(currency.code)}
                >
                  <Text style={styles.currencySymbol}>{currency.symbol}</Text>
                  <Text style={styles.currencyLabel}>{currency.name}</Text>
                  {isSelected && <Ionicons name="checkmark" size={20} color={theme.colors.primary} />}
                </TouchableOpacity>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end' as const,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheet: {
    backgroundColor: theme.colors.surface,
    borderTopLeftRadius: theme.borderRadius['2xl'],
    borderTopRightRadius: theme.borderRadius['2xl'],
    padding: theme.spacing[6],
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.colors.border,
    alignSelf: 'center' as const,
    marginBottom: theme.spacing[4],
  },
  modalTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  currencyList: {
    maxHeight: 360,
  },
  currencyItem: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3.5],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: theme.spacing[2],
  },
  currencyItemSelected: {
    backgroundColor: theme.colors.primaryLight,
  },
  currencySymbol: {
    fontSize: 18,
    fontFamily: fontFamilies.semiBold,
    color: theme.colors.textPrimary,
    width: 30,
  },
  currencyLabel: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
    flex: 1,
  },
});
