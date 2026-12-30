import { View, TouchableOpacity, Animated } from 'react-native';
import React from 'react';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles } from '@/theme';
import { createStyles } from './fabStyles';

interface Props {
  activeTab: 'expenses' | 'income';
  canEdit: boolean;
  isMultiSelect: boolean;
  fabOpen: boolean;
  fabAnimation: Animated.Value;
  toggleFab: () => void;
  handleScanReceipt: () => void;
  handleVoiceInput: () => void;
  handleAddExpense: () => void;
  /** Long-press on the add button; absent when there is no unfinished draft. */
  onResumeDraft?: () => void;
}

const OPTION_OFFSETS = [-180, -120, -60];

/** Income "+" button, or the expense speed-dial (scan / voice / manual) with its scrim. */
export function ExpensesMobileFab(p: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { fabAnimation } = p;

  if (p.activeTab === 'income') {
    if (!p.canEdit) return null;
    return (
      <View style={styles.fabContainer}>
        <TouchableOpacity
          accessibilityRole="button" accessibilityLabel={t('incomes.addIncome')}
          style={[styles.fab, { backgroundColor: theme.colors.success }]}
          onPress={() => router.push('/income/new')}
          activeOpacity={0.9}
        >
          <Ionicons name="add" size={28} color={theme.colors.onSemantic} />
        </TouchableOpacity>
      </View>
    );
  }

  const options = [
    { icon: 'qr-code' as const, label: t('expenses.scanReceipt'), onPress: p.handleScanReceipt, bg: undefined },
    { icon: 'radio' as const, label: t('expenses.voiceInput'), onPress: p.handleVoiceInput, bg: theme.colors.accent },
    { icon: 'create' as const, label: t('expenses.manualEntry'), onPress: p.handleAddExpense, bg: theme.colors.primary },
  ];

  return (
    <>
      {p.fabOpen && p.canEdit && (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('a11y.close')} style={styles.fabOverlay} activeOpacity={1} onPress={p.toggleFab} />
      )}
      {p.canEdit && !p.isMultiSelect && (
        <View style={styles.fabContainer}>
          {options.map((o, i) => (
            <Animated.View
              key={o.icon}
              style={[
                styles.fabOption,
                {
                  transform: [
                    { translateY: fabAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, OPTION_OFFSETS[i]] }) },
                    { scale: fabAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) },
                  ],
                  opacity: fabAnimation,
                },
              ]}
            >
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={o.label}
                style={[styles.fabOptionButton, o.bg ? { backgroundColor: o.bg } : null]}
                onPress={o.onPress}
              >
                <Ionicons name={o.icon} size={22} color={theme.colors.textInverse} />
              </TouchableOpacity>
              <Animated.Text style={[styles.fabOptionLabel, { opacity: fabAnimation }]}>{o.label}</Animated.Text>
            </Animated.View>
          ))}

          <TouchableOpacity
            accessibilityRole="button" accessibilityLabel={t('expenses.addExpense')}
            style={styles.fab}
            onPress={p.toggleFab}
            onLongPress={p.onResumeDraft}
            activeOpacity={0.9}
          >
            <Animated.View
              style={{
                transform: [
                  { rotate: fabAnimation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }) },
                ],
              }}
            >
              <Ionicons name="add" size={28} color={theme.colors.textInverse} />
            </Animated.View>
          </TouchableOpacity>
        </View>
      )}
    </>
  );
}
