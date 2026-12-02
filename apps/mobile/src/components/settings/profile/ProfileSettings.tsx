import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  FlatList,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/authStore';
import { useTheme, useStyles, type Theme } from '@/theme';
import { api } from '@/services/api';
import { SettingsScreenKeyboardScroll } from '../SettingsScreenKeyboardScroll';
import { useSettingsPane } from '../SettingsPaneContext';
import { ChangeEmailDialog } from './ChangeEmailDialog';
import { SheetDialog } from '@/components/SheetDialog';
import type { Currency, SettleMethod } from '@budget/shared-types';
import { SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import {
  isValidPaymentHandle,
  normalizePaymentHandle,
  getPaymentConsequence,
  getAvailableMethods,
  isValidPaymentMethodList,
  toPaymentMethodPayload,
  seedPaymentMethodRows,
  type PaymentMethodRow,
} from '@/utils/paymentInfo';
import { fontFamilies } from '@/theme/typography';

const CURRENCIES: Currency[] = SUPPORTED_CURRENCIES.map((c) => c.code);

const PAYMENT_METHOD_LABEL_KEYS: Record<SettleMethod, string> = {
  revolut: 'trip.paymentMethodRevolut',
  paypal: 'trip.paymentMethodPaypal',
  blik: 'trip.paymentMethodBlik',
  cash: 'trip.paymentMethodCash',
  other: 'trip.paymentMethodOther',
};

const PAYMENT_HANDLE_PLACEHOLDER_KEYS: Record<SettleMethod, string> = {
  revolut: 'trip.paymentHandlePlaceholderRevolut',
  paypal: 'trip.paymentHandlePlaceholderPaypal',
  blik: 'trip.paymentHandlePlaceholderBlik',
  cash: 'trip.paymentHandlePlaceholderGeneric',
  other: 'trip.paymentHandlePlaceholderGeneric',
};
const TIMEZONES: string[] = [
  'Africa/Abidjan', 'Africa/Accra', 'Africa/Algiers', 'Africa/Cairo', 'Africa/Casablanca',
  'Africa/Johannesburg', 'Africa/Lagos', 'Africa/Nairobi', 'Africa/Tunis',
  'America/Anchorage', 'America/Argentina/Buenos_Aires', 'America/Bogota', 'America/Chicago',
  'America/Denver', 'America/Edmonton', 'America/Halifax', 'America/Havana',
  'America/Lima', 'America/Los_Angeles', 'America/Manaus', 'America/Mexico_City',
  'America/New_York', 'America/Phoenix', 'America/Santiago', 'America/Sao_Paulo',
  'America/St_Johns', 'America/Toronto', 'America/Vancouver', 'America/Winnipeg',
  'Asia/Almaty', 'Asia/Baghdad', 'Asia/Baku', 'Asia/Bangkok', 'Asia/Beirut',
  'Asia/Colombo', 'Asia/Dhaka', 'Asia/Dubai', 'Asia/Hong_Kong', 'Asia/Irkutsk',
  'Asia/Istanbul', 'Asia/Jakarta', 'Asia/Jerusalem', 'Asia/Kabul', 'Asia/Kamchatka',
  'Asia/Karachi', 'Asia/Kathmandu', 'Asia/Kolkata', 'Asia/Krasnoyarsk', 'Asia/Kuala_Lumpur',
  'Asia/Kuwait', 'Asia/Magadan', 'Asia/Manila', 'Asia/Novosibirsk', 'Asia/Omsk',
  'Asia/Riyadh', 'Asia/Seoul', 'Asia/Shanghai', 'Asia/Singapore', 'Asia/Taipei',
  'Asia/Tashkent', 'Asia/Tbilisi', 'Asia/Tehran', 'Asia/Tokyo', 'Asia/Vladivostok',
  'Asia/Yakutsk', 'Asia/Yekaterinburg', 'Asia/Yerevan',
  'Atlantic/Azores', 'Atlantic/Cape_Verde', 'Atlantic/Reykjavik',
  'Australia/Adelaide', 'Australia/Brisbane', 'Australia/Darwin', 'Australia/Hobart',
  'Australia/Melbourne', 'Australia/Perth', 'Australia/Sydney',
  'Europe/Amsterdam', 'Europe/Athens', 'Europe/Belgrade', 'Europe/Berlin', 'Europe/Brussels',
  'Europe/Bucharest', 'Europe/Budapest', 'Europe/Copenhagen', 'Europe/Dublin', 'Europe/Helsinki',
  'Europe/Kyiv', 'Europe/Lisbon', 'Europe/London', 'Europe/Madrid', 'Europe/Milan',
  'Europe/Minsk', 'Europe/Moscow', 'Europe/Oslo', 'Europe/Paris', 'Europe/Prague',
  'Europe/Riga', 'Europe/Rome', 'Europe/Samara', 'Europe/Sofia', 'Europe/Stockholm',
  'Europe/Tallinn', 'Europe/Vienna', 'Europe/Vilnius', 'Europe/Warsaw', 'Europe/Zurich',
  'Indian/Maldives', 'Indian/Mauritius',
  'Pacific/Auckland', 'Pacific/Chatham', 'Pacific/Fiji', 'Pacific/Guadalcanal',
  'Pacific/Guam', 'Pacific/Honolulu', 'Pacific/Tongatapu',
  'UTC',
];

/**
 * Stable accessible-name id for the timezone sheet's title, wired to the
 * desktop dialog's `aria-labelledby`. A fixed id is safe for the same reason
 * `ExpenseDialog.tsx`'s is: only one instance of this sheet is ever mounted.
 */
const TIMEZONE_SHEET_TITLE_ID = 'timezone-sheet-title';

/**
 * The profile settings body: name, email, timezone, display currency, the
 * payment handles a receipt-split guest link pays to, and a row through to the
 * subscription plan.
 *
 * Lifted out of `app/settings/profile.tsx` unchanged so the desktop settings
 * shell can host it as a pane — `src/` may not import from `app/`, so a route
 * file is not somewhere a pane can render from. The route is now a thin
 * wrapper around `SettingsRoute`, the one file that decides mobile vs desktop.
 * The frame owns the `SafeAreaView` this file used to own, and
 * `SettingsScreenKeyboardScroll` — not `SettingsScreenScroll` — is what
 * replaces the `KeyboardAwareScreen`: this screen has four text inputs, two of
 * them (the payment handles) above a Save button that would otherwise need two
 * taps while the keyboard is open.
 *
 * The timezone picker is a `SheetDialog` now, a sibling of the scroller exactly
 * where its old raw `Modal` sat — a `Modal` renders as an overlay regardless of
 * where in the tree it sits, and so does `SheetDialog`'s. It fixes a real defect
 * along the way: the old `Modal` carried no `onRequestClose`, so Esc on web and
 * the Android hardware back button both did nothing while it was open.
 * `SheetDialog`'s header + search + list keep the exact box they always had
 * (`sheetStyle` restores the old corner radius and the old flat bottom padding
 * — via `insetFloor`, so a device with a gesture nav bar now clears it instead
 * of sitting under it, the one documented pixel change, same shape as the
 * `SheetDialog` wrapper's own FinancialHealthWidget migration) and
 * `desktopScroll={false}`, since the `FlatList` is already the sheet's one
 * scroller.
 *
 * ## Saving reports completion by alerting, and still does
 *
 * Every write here ends in a `showAlert`, never in a navigation — `handleSaveName`,
 * `handleTimezoneChange` and `handleSavePaymentMethods` all alert on success, and
 * `handleCurrencyChange` delegates to `authStore.setCurrency`, which is optimistic
 * and deliberately silent. Checked rather than assumed, because a screen that
 * signals by navigating has nothing to say inside a pane, where there is no back.
 * None of these do. `showAlert`, not `Alert.alert`: the latter is a no-op on
 * react-native-web, so on desktop the user would get no confirmation at all.
 *
 * ## The email row
 *
 * On mobile it pushes `/settings/change-email`, as it always has. In a pane it
 * opens {@link ChangeEmailDialog} instead, because a pane has no back — pushing
 * a full-page route from inside the shell would replace the whole settings
 * layout with a two-field form and offer only the browser's back button to
 * return.
 *
 * `useSettingsPane().desktop` answers only the *width* question, and only on
 * web: below `DESKTOP_MIN_WIDTH` a browser gets the route, exactly as a phone
 * does. It is not what keeps the dialog off the phone — `ChangeEmailDialog` is
 * a Metro platform split whose native file is a real no-op, so the import
 * below resolves to nothing at all in the native graph. That is why this call
 * site can import it unconditionally, and why a mistake in this branch cannot
 * put a raw `<div>` in front of a phone.
 */
export function ProfileSettings() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { user, updateUser, setCurrency, setPaymentMethods } = useAuthStore();
  const { desktop } = useSettingsPane();

  const [changingEmail, setChangingEmail] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [editingName, setEditingName] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [timezonePicker, setTimezonePicker] = useState(false);
  const [timezoneSearch, setTimezoneSearch] = useState('');

  // Seeded once on mount: `paymentMethods` when non-empty, else the legacy single
  // pair as one pre-filled row, else empty — see seedPaymentMethodRows. Local edits
  // (add/remove/change) accumulate here until Save persists the whole list in one call.
  const [paymentRows, setPaymentRows] = useState<PaymentMethodRow[]>(() => seedPaymentMethodRows(user));
  const [paymentSaveAttempted, setPaymentSaveAttempted] = useState(false);

  const filteredTimezones = useMemo(() => {
    if (!timezoneSearch.trim()) return TIMEZONES;
    const q = timezoneSearch.toLowerCase();
    return TIMEZONES.filter((tz) => tz.toLowerCase().includes(q));
  }, [timezoneSearch]);

  /**
   * Mounting the dialog is what makes a half-finished change resumable: it is
   * rendered conditionally, so it unmounts on close and remounts on open, and
   * `ChangeEmailView`'s mount effect re-reads the pending record from
   * `secureStorage` — the same path an app restart takes. Nothing on this side
   * clears that record, and nothing here should start.
   */
  const handleChangeEmail = () => {
    if (desktop) {
      setChangingEmail(true);
      return;
    }
    router.push('/settings/change-email' as any);
  };

  const handleSaveName = async () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed.length < 2) {
      showAlert(t('common.error'), t('validation.nameMin2'));
      return;
    }
    setIsSaving(true);
    try {
      await api.updateProfile({ name: trimmed });
      updateUser({ name: trimmed });
      setEditingName(false);
      showAlert(t('common.success'), t('settings.profileUpdated'));
    } catch (e) {
      showAlert(t('common.error'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCurrencyChange = (currency: Currency) => {
    // setCurrency no-ops on an unchanged value, updates locally first, and
    // persists in the background (offline-tolerant; failures logged, not alerted).
    setCurrency(currency);
  };

  const handleTimezoneChange = async (timezone: string) => {
    if (timezone === user?.timezone) {
      setTimezonePicker(false);
      return;
    }
    try {
      await api.updateProfile({ timezone });
      updateUser({ timezone });
      setTimezonePicker(false);
      showAlert(t('common.success'), t('settings.timezoneUpdated'));
    } catch (e) {
      showAlert(t('common.error'), e instanceof Error ? e.message : t('errors.unknown'));
    }
  };

  const handleAddPaymentRow = () => {
    const available = getAvailableMethods(paymentRows, paymentRows.length);
    if (available.length === 0) return; // all 5 methods already used — Add is hidden in this case anyway
    setPaymentRows((prev) => [...prev, { method: available[0], handle: '' }]);
    setPaymentSaveAttempted(false);
  };

  const handleRemovePaymentRow = (index: number) => {
    setPaymentRows((prev) => prev.filter((_, i) => i !== index));
    setPaymentSaveAttempted(false);
  };

  const handleSelectRowMethod = (index: number, method: SettleMethod) => {
    setPaymentRows((prev) => prev.map((row, i) => (i === index ? { ...row, method } : row)));
    setPaymentSaveAttempted(false);
  };

  const handleChangeRowHandle = (index: number, handle: string) => {
    setPaymentRows((prev) => prev.map((row, i) => (i === index ? { ...row, handle } : row)));
    setPaymentSaveAttempted(false);
  };

  const handleSavePaymentMethods = () => {
    setPaymentSaveAttempted(true);
    if (!isValidPaymentMethodList(paymentRows)) return;
    setPaymentMethods(toPaymentMethodPayload(paymentRows));
    showAlert(t('common.success'), t('trip.paymentInfoSaved'));
  };

  return (
    <>
      <SettingsScreenKeyboardScroll style={styles.scrollView} contentContainerStyle={styles.content}>
        {/* Avatar */}
        <View style={styles.avatarRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(user?.name || 'U')[0].toUpperCase()}
            </Text>
          </View>
          <View style={styles.avatarInfo}>
            <Text style={styles.userName}>{user?.name}</Text>
            <Text style={styles.userEmail}>{user?.email}</Text>
          </View>
        </View>

        {/* Name, Email, Timezone */}
        <View style={styles.card}>
          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>{t('settings.name')}</Text>
            {editingName ? (
              <View style={styles.editRow}>
                <TextInput
                  style={styles.editInput}
                  value={name}
                  onChangeText={setName}
                  placeholderTextColor={theme.colors.textTertiary}
                  autoFocus
                />
                <TouchableOpacity
                  style={styles.saveButton}
                  onPress={handleSaveName}
                  disabled={isSaving}
                >
                  <Ionicons name="checkmark" size={18} color={theme.colors.textInverse} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => { setEditingName(false); setName(user?.name || ''); }}
                >
                  <Ionicons name="close" size={18} color={theme.colors.textSecondary} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.fieldValueRow} onPress={() => setEditingName(true)}>
                <Text style={styles.fieldValue}>{user?.name}</Text>
                <Ionicons name="pencil-outline" size={16} color={theme.colors.textTertiary} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.divider} />

          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>{t('settings.email')}</Text>
            <TouchableOpacity style={styles.fieldValueRow} onPress={handleChangeEmail}>
              <Text style={styles.fieldValue}>{user?.email}</Text>
              <Ionicons name="pencil-outline" size={16} color={theme.colors.textTertiary} />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          <View style={styles.fieldRow}>
            <Text style={styles.fieldLabel}>{t('settings.timezone')}</Text>
            <TouchableOpacity style={styles.fieldValueRow} onPress={() => { setTimezoneSearch(''); setTimezonePicker(true); }}>
              <Text style={styles.fieldValue}>{user?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone}</Text>
              <Ionicons name="pencil-outline" size={16} color={theme.colors.textTertiary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Currency */}
        <Text style={styles.fieldLabelOutside}>{t('settings.currency')}</Text>
        <View style={styles.chipRow}>
          {CURRENCIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.chip, user?.currencyCode === c && styles.chipActive]}
              onPress={() => handleCurrencyChange(c)}
            >
              <Text style={[styles.chipText, user?.currencyCode === c && styles.chipTextActive]}>
                {c}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Payment details for split links — up to 5 methods, one handle each */}
        <Text style={[styles.fieldLabelOutside, { marginTop: theme.spacing[6] }]}>
          {t('trip.paymentSettingsTitle')}
        </Text>
        <View style={styles.card}>
          <Text style={styles.paymentHint}>{t('settings.paymentConsequenceHint')}</Text>

          {paymentRows.map((row, index) => {
            // Normalized, not merely trimmed: a user types the `@name` form both
            // Revolut and PayPal display, and the stored handle must not carry it.
            const trimmedHandle = normalizePaymentHandle(row.handle);
            const handleMissing = trimmedHandle.length === 0;
            const handleInvalid = !handleMissing && !isValidPaymentHandle(trimmedHandle);
            // Only methods not already claimed by a DIFFERENT row — the picker can
            // never let this row duplicate a sibling's method (the DB's
            // @@unique([userId, method]) would 400 on save otherwise).
            const availableForRow = getAvailableMethods(paymentRows, index);

            return (
              <View key={index} style={styles.paymentRow}>
                {index > 0 && <View style={styles.divider} />}
                <View style={styles.paymentHandleHeaderRow}>
                  <Text style={styles.fieldLabel}>{t('trip.paymentMethod')}</Text>
                  <TouchableOpacity onPress={() => handleRemovePaymentRow(index)}>
                    <Ionicons name="trash-outline" size={18} color={theme.colors.textTertiary} />
                  </TouchableOpacity>
                </View>
                <View style={[styles.chipRow, { marginTop: theme.spacing[2] }]}>
                  {availableForRow.map((m) => (
                    <TouchableOpacity
                      key={m}
                      style={[styles.chip, row.method === m && styles.chipActive]}
                      onPress={() => handleSelectRowMethod(index, m)}
                    >
                      <Text style={[styles.chipText, row.method === m && styles.chipTextActive]}>
                        {t(PAYMENT_METHOD_LABEL_KEYS[m])}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={[styles.fieldLabel, { marginTop: theme.spacing[3] }]}>{t('trip.paymentHandle')}</Text>
                <TextInput
                  style={styles.paymentInput}
                  value={row.handle}
                  onChangeText={(v) => handleChangeRowHandle(index, v)}
                  placeholder={t(PAYMENT_HANDLE_PLACEHOLDER_KEYS[row.method])}
                  placeholderTextColor={theme.colors.textTertiary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType={getPaymentConsequence(row.method) === 'manual' ? 'phone-pad' : 'default'}
                />
                {getPaymentConsequence(row.method) === 'manual' && (
                  <Text style={styles.paymentSubHint}>{t('trip.paymentHandleBlikHint')}</Text>
                )}
                {paymentSaveAttempted && handleInvalid && (
                  <Text style={styles.invalid}>{t('settings.invalidPaymentHandle')}</Text>
                )}
                {paymentSaveAttempted && handleMissing && (
                  <Text style={styles.invalid}>{t('trip.paymentHandleRequired')}</Text>
                )}
              </View>
            );
          })}

          {paymentRows.length < 5 && (
            <TouchableOpacity style={styles.addPaymentMethodRow} onPress={handleAddPaymentRow}>
              <Ionicons name="add-circle-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.addPaymentMethodText}>{t('settings.addPaymentMethod')}</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.saveButtonFull} onPress={handleSavePaymentMethods}>
            <Text style={styles.saveButtonFullText}>{t('common.save')}</Text>
          </TouchableOpacity>
        </View>

        {/* Subscription */}
        <View style={[styles.card, { marginTop: theme.spacing[6] }]}>
          <TouchableOpacity
            style={styles.fieldRow}
            onPress={() => router.push('/subscription' as any)}
          >
            <View style={styles.fieldValueRow}>
              <Ionicons name="diamond-outline" size={18} color={theme.colors.textSecondary} />
              <Text style={styles.fieldLabel}>{t('subscription.managePlan')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textTertiary} />
          </TouchableOpacity>
        </View>
      </SettingsScreenKeyboardScroll>

      {/* Timezone Picker */}
      <SheetDialog
        visible={timezonePicker}
        onClose={() => setTimezonePicker(false)}
        titleId={TIMEZONE_SHEET_TITLE_ID}
        keyboardAvoiding
        padBottom={0}
        insetFloor={theme.spacing[6]}
        scrimColor="rgba(0,0,0,0.5)"
        sheetStyle={styles.timezoneSheetBox}
        desktopScroll={false}
      >
        <View style={styles.modalHeader}>
          <Text nativeID={TIMEZONE_SHEET_TITLE_ID} style={styles.modalTitle}>{t('settings.timezone')}</Text>
          <TouchableOpacity onPress={() => setTimezonePicker(false)}>
            <Ionicons name="close" size={24} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        </View>
        <TextInput
          style={styles.modalSearch}
          placeholder={t('settings.timezoneSearch')}
          placeholderTextColor={theme.colors.textTertiary}
          value={timezoneSearch}
          onChangeText={setTimezoneSearch}
          autoFocus
        />
        <FlatList
          data={filteredTimezones}
          keyExtractor={(item) => item}
          keyboardShouldPersistTaps="handled"
          style={styles.modalList}
          renderItem={({ item }) => {
            const isSelected = item === (user?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone);
            return (
              <TouchableOpacity
                style={[styles.modalItem, isSelected && styles.modalItemActive]}
                onPress={() => handleTimezoneChange(item)}
              >
                <Text style={[styles.modalItemText, isSelected && styles.modalItemTextActive]}>
                  {item.replace(/_/g, ' ')}
                </Text>
                {isSelected && (
                  <Ionicons name="checkmark" size={18} color={theme.colors.primary} />
                )}
              </TouchableOpacity>
            );
          }}
        />
      </SheetDialog>

      {changingEmail && <ChangeEmailDialog onClose={() => setChangingEmail(false)} />}
    </>
  );
}

const createStyles = (theme: Theme) => ({
  scrollView: {
    flex: 1,
  },
  content: {
    padding: theme.spacing[4],
    paddingBottom: theme.spacing[10],
  },
  avatarRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    marginBottom: theme.spacing[4],
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  avatarText: {
    ...theme.textStyles.h2,
    color: theme.colors.textInverse,
  },
  avatarInfo: {
    marginLeft: theme.spacing[4],
    flex: 1,
  },
  userName: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
  },
  userEmail: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[0.5],
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
  },
  fieldRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    minHeight: 32,
  },
  fieldLabel: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
  },
  fieldLabelOutside: {
    ...theme.textStyles.body,
    color: theme.colors.textSecondary,
    marginTop: theme.spacing[4],
    marginBottom: theme.spacing[2],
  },
  fieldValue: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
  },
  fieldValueRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
  },
  divider: {
    height: 1,
    backgroundColor: theme.colors.divider,
    marginVertical: theme.spacing[3],
  },
  editRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    flex: 1,
    marginLeft: theme.spacing[3],
  },
  editInput: {
    flex: 1,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[2],
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.textPrimary,
  },
  saveButton: {
    backgroundColor: theme.colors.primary,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  cancelButton: {
    backgroundColor: theme.colors.surfaceSecondary,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  chipRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: theme.spacing[2],
  },
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[1],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[3],
    borderWidth: 2,
    borderColor: theme.colors.border,
  },
  chipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.primaryLight,
  },
  chipText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.textTertiary,
  },
  chipTextActive: {
    color: theme.colors.primary,
    fontWeight: '600' as const,
  },
  paymentHint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
  },
  paymentRow: {
    marginTop: theme.spacing[4],
  },
  paymentHandleHeaderRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
  },
  addPaymentMethodRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginTop: theme.spacing[4],
    paddingVertical: theme.spacing[2],
  },
  addPaymentMethodText: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.primary,
  },
  paymentInput: {
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing[2],
  },
  paymentSubHint: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[1.5],
  },
  invalid: {
    ...theme.textStyles.bodySmMedium,
    color: theme.colors.danger,
    marginTop: theme.spacing[1.5],
  },
  saveButtonFull: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[3.5],
    alignItems: 'center' as const,
    marginTop: theme.spacing[4],
  },
  saveButtonFullText: {
    ...theme.textStyles.button,
    color: theme.colors.textInverse,
  },
  // Deviations from `SheetDialog`'s canonical sheet box, kept so the phone's
  // pixels do not move: this sheet predates the wrapper with its own bordered
  // header (below) rather than the wrapper's drag handle, at a tighter corner
  // radius, and every child brings its own padding — so the sheet itself must
  // have none. The old flat `paddingBottom: theme.spacing[6]` (which, like
  // `FinancialHealthWidget`'s, never accounted for the system navigation bar)
  // is now `insetFloor={theme.spacing[6]}` on the `SheetDialog` itself:
  // identical with no bar, and taller only enough to clear one where present.
  timezoneSheetBox: {
    borderTopLeftRadius: theme.borderRadius.lg,
    borderTopRightRadius: theme.borderRadius.lg,
    maxHeight: '70%' as const,
    paddingHorizontal: 0,
    paddingTop: 0,
  },
  modalHeader: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    padding: theme.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.divider,
  },
  modalTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
  },
  modalSearch: {
    margin: theme.spacing[4],
    marginBottom: 0,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
    fontFamily: fontFamilies.regular,
    fontSize: 15,
    color: theme.colors.textPrimary,
  },
  modalList: {
    marginTop: theme.spacing[2],
    // NOT flex:1 — the sheet is sized by content (`timezoneSheetBox`'s
    // `maxHeight` only), so flex:1 (flexBasis:0 + grow) would collapse this
    // list to height 0 on native. flexShrink sizes it to content and still
    // lets it shrink/scroll within the sheet's cap — same fix, same reason,
    // as `FinancialHealthWidget`'s `sheetScroll`.
    flexShrink: 1,
  },
  modalItem: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
  },
  modalItemActive: {
    backgroundColor: theme.colors.primaryLight,
  },
  modalItemText: {
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    flex: 1,
  },
  modalItemTextActive: {
    color: theme.colors.primary,
    fontWeight: '600' as const,
  },
});
