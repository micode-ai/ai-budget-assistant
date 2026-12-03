import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { DatePicker } from '@/components/DatePicker';
import { useAccountStore } from '@/stores/accountStore';
import { useAuthStore } from '@/stores/authStore';
import { useTheme, useStyles, type Theme } from '@/theme';
import { KeyboardAwareScreen } from '@/components/KeyboardAwareScreen';
import { SUPPORTED_CURRENCIES, formatCurrency, generateUUID } from '@budget/shared-utils';
import type { Currency, TripBudgetEstimate } from '@budget/shared-types';
import { api } from '@/services/api';
import { fontFamilies } from '@/theme/typography';

const DEFAULT_END_DATE = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

export default function NewTripScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { createTripAccount, isLoading } = useAccountStore();
  const { user } = useAuthStore();

  const [name, setName] = useState('');
  const [currencyCode, setCurrencyCode] = useState<Currency>(user?.currencyCode || 'USD');
  const [tripEndDate, setTripEndDate] = useState<Date>(DEFAULT_END_DATE);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [travellers, setTravellers] = useState('2');
  const [estimate, setEstimate] = useState<TripBudgetEstimate | null>(null);
  const [useEstimate, setUseEstimate] = useState(true);

  const travellerCount = Math.min(50, Math.max(1, parseInt(travellers, 10) || 1));
  const days = Math.max(1, Math.min(365, Math.ceil((tripEndDate.getTime() - Date.now()) / 86_400_000) + 1));

  // Best-effort: any failure (offline, no past trips) just hides the card.
  useEffect(() => {
    let cancelled = false;
    api
      .getBudgetEstimate(days, travellerCount)
      .then((r) => !cancelled && setEstimate(r))
      .catch(() => !cancelled && setEstimate(null));
    return () => {
      cancelled = true;
    };
  }, [days, travellerCount]);

  const onDateChange = (selected?: Date) => {
    // `!== 'ios'` (not `=== 'android'`) so web closes too; iOS keeps the
    // inline calendar open behind its own Done button.
    if (Platform.OS !== 'ios') {
      setShowDatePicker(false);
    }
    if (selected) {
      setTripEndDate(selected);
    }
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      showAlert(t('errors.error'), t('trip.nameRequired'));
      return;
    }

    try {
      const account = await createTripAccount(
        name.trim(),
        tripEndDate.toISOString().slice(0, 10),
        currencyCode,
      );
      if (estimate?.available && useEstimate) {
        // Best-effort and editable later; a failure must not block the trip itself.
        api
          .createBudget(
            {
              localId: generateUUID(),
              name: name.trim(),
              amount: estimate.total,
              currencyCode: estimate.currencyCode,
              period: 'custom',
              startDate: new Date().toISOString().slice(0, 10),
              endDate: tripEndDate.toISOString().slice(0, 10),
            } as any,
            account.id,
          )
          .catch((e: unknown) => console.warn('trip budget create failed', e));
      }
      // This screen is a modal pushed on top of another modal
      // (account/create). Replacing a modal-presented screen with a
      // non-modal one in place is unreliable on native-stack — dismiss
      // both modals first, then push the destination as a fresh card.
      router.dismissAll();
      router.push(`/account/${account.id}`);
    } catch (e) {
      showAlert(t('errors.error'), e instanceof Error ? e.message : t('errors.unknown'));
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAwareScreen style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Trip Name */}
        <Text style={styles.label}>{t('trip.tripName')}</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder={t('trip.tripNamePlaceholder')}
          placeholderTextColor={theme.colors.textTertiary}
          autoFocus
        />

        {/* End Date */}
        <Text style={styles.label}>{t('trip.endDate')}</Text>
        <TouchableOpacity style={styles.dateButton} onPress={() => setShowDatePicker(true)}>
          <Ionicons name="calendar-outline" size={20} color={theme.colors.textPrimary} />
          <Text style={styles.dateButtonText}>
            {tripEndDate.toLocaleDateString(undefined, {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </Text>
        </TouchableOpacity>

        {showDatePicker && (
          <DatePicker
            value={tripEndDate}
            iosDisplay="inline"
            minimumDate={new Date()}
            onChange={onDateChange}
          />
        )}

        {Platform.OS === 'ios' && showDatePicker && (
          <TouchableOpacity style={styles.dateConfirmButton} onPress={() => setShowDatePicker(false)}>
            <Text style={styles.dateConfirmText}>{t('common.done')}</Text>
          </TouchableOpacity>
        )}

        {/* Travellers */}
        <Text style={styles.label}>{t('trip.travellers')}</Text>
        <TextInput
          style={styles.input}
          value={travellers}
          onChangeText={(v) => setTravellers(v.replace(/[^0-9]/g, '').slice(0, 2))}
          keyboardType="number-pad"
          placeholderTextColor={theme.colors.textTertiary}
        />

        {/* Budget estimate from past trips */}
        {estimate?.available && (
          <TouchableOpacity
            style={styles.estimateCard}
            onPress={() => setUseEstimate((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: useEstimate }}
          >
            <Ionicons
              name={useEstimate ? 'checkbox' : 'square-outline'}
              size={22}
              color={theme.colors.primary}
            />
            <View style={styles.estimateText}>
              <Text style={styles.estimateTitle}>
                {t('trip.budgetEstimateTitle', {
                  total: formatCurrency(estimate.total, estimate.currencyCode),
                })}
              </Text>
              <Text style={styles.estimateBody}>
                {t('trip.budgetEstimateBody', {
                  days: estimate.days,
                  count: estimate.travellers,
                  trips: estimate.basedOnTrips,
                })}
              </Text>
              {estimate.categories.length > 0 && (
                <Text style={styles.estimateBody}>
                  {estimate.categories.map((c) => `${c.name} ${c.percent}%`).join(' · ')}
                </Text>
              )}
              {estimate.confidence === 'low' && (
                <Text style={styles.estimateBody}>{t('trip.budgetEstimateLow')}</Text>
              )}
            </View>
          </TouchableOpacity>
        )}

        {/* Currency */}
        <Text style={styles.label}>{t('trip.currency')}</Text>
        <View style={styles.currencyRow}>
          {SUPPORTED_CURRENCIES.map((c) => (
            <TouchableOpacity
              key={c.code}
              style={[styles.currencyChip, currencyCode === c.code && styles.currencyChipActive]}
              onPress={() => setCurrencyCode(c.code)}
            >
              <Text style={[styles.currencyText, currencyCode === c.code && styles.currencyTextActive]}>
                {c.code}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Create Button */}
        <TouchableOpacity
          style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
          onPress={handleCreate}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color={theme.colors.textInverse} />
          ) : (
            <Text style={styles.submitButtonText}>{t('trip.createTrip')}</Text>
          )}
        </TouchableOpacity>
      </KeyboardAwareScreen>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: theme.spacing[5],
  },
  label: {
    ...theme.textStyles.label,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
    marginTop: theme.spacing[4],
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3.5],
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  dateButton: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
  },
  dateButtonText: {
    fontFamily: fontFamilies.regular,
    fontSize: 16,
    color: theme.colors.textPrimary,
  },
  dateConfirmButton: {
    marginTop: theme.spacing[3],
    alignSelf: 'flex-end' as const,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
  },
  dateConfirmText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textInverse,
  },
  currencyRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  currencyChip: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2.5],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius['2xl'],
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  currencyChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  currencyText: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textSecondary,
  },
  currencyTextActive: {
    color: theme.colors.primary,
    fontWeight: '600' as const,
  },
  estimateCard: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
    marginTop: theme.spacing[4],
    padding: theme.spacing[4],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primaryLight,
  },
  estimateText: { flex: 1, gap: theme.spacing[1] },
  estimateTitle: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  estimateBody: { ...theme.textStyles.bodySmMedium, color: theme.colors.textSecondary },
  submitButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    alignItems: 'center' as const,
    marginTop: theme.spacing[8],
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.textInverse,
  },
});
