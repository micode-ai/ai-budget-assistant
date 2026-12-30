import React, { useState, useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, TextInput, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import type { Expense } from '@budget/shared-types';
import { isDesktopWeb } from '@/components/webLayout.constants';
import { useRecentPlacesStore } from '@/stores/recentPlacesStore';
import { ExpenseMapView } from '@/components/map/ExpenseMapView';
import { captureCurrentLocation, requestLocationPermission } from '@/services/locationCapture';
import { api } from '@/services/api';
import { showAlert } from '@/utils/alert';
import { fontFamilies } from '@/theme/typography';

type SearchResult = { lat: number; lng: number; name: string };

type Place = NonNullable<Expense['location']>;

interface Props {
  initial: Place | null;
  /** Called only when the place really changed; the caller decides whether that is a write. */
  onPick: (place: Place) => void;
  onClose: () => void;
}

/**
 * The manual pin picker, as a sheet over whatever opened it. It used to be a route, which a desktop
 * dialog (an RN `Modal`) covered, and which could not hand a place back to an unsaved form.
 */
export function LocationPickerSheet({ initial: current, onPick, onClose }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const desktop = isDesktopWeb(width);
  const recents = useRecentPlacesStore((s) => s.recents);
  const addRecent = useRecentPlacesStore((s) => s.addRecent);

  const initial = current && !(current.lat === 0 && current.lng === 0)
    ? { lat: current.lat, lng: current.lng }
    : null;
  const initialName = current?.name ?? null;

  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(initial);
  // Set only when the pin came from a search result (a hand-placed pin has no name).
  const [pinName, setPinName] = useState<string | null>(initialName);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  // Current GPS, captured silently on open (only if permission is already
  // granted) — used to center the map near the user and to bias search results.
  const [myLocation, setMyLocation] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const loc = await captureCurrentLocation({ force: true });
      if (!cancelled && loc) setMyLocation(loc);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Debounced forward-geocoding of the typed query, biased toward the user.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.geocodeSearch(q, myLocation ?? undefined);
        setResults(res.results ?? []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [query, myLocation]);

  const selectResult = (r: SearchResult) => {
    setPin({ lat: r.lat, lng: r.lng });
    setPinName(r.name || null);
    if (r.name) addRecent({ lat: r.lat, lng: r.lng, name: r.name });
    setResults([]);
    setQuery('');
  };

  // Recents show when the box is empty; while searching, any recent that matches
  // the query is surfaced above the fresh Nominatim results.
  const trimmedQuery = query.trim();
  const lowerQuery = trimmedQuery.toLowerCase();
  const isSearching = trimmedQuery.length >= 3;
  const showRecents = !isSearching && recents.length > 0;
  const matchingRecents = isSearching
    ? recents.filter((r) => r.name.toLowerCase().includes(lowerQuery))
    : [];
  const searchRows: (SearchResult & { recent: boolean })[] = [
    ...matchingRecents.map((r) => ({ ...r, recent: true })),
    ...results
      .filter((r) => !matchingRecents.some((m) => m.name.toLowerCase() === r.name.toLowerCase()))
      .map((r) => ({ ...r, recent: false })),
  ].slice(0, 6);

  const handleMyLocation = async () => {
    const granted = await requestLocationPermission();
    if (!granted) {
      showAlert(t('location.sectionTitle'), t('location.permissionDenied'));
      return;
    }
    const loc = await captureCurrentLocation({ force: true });
    if (loc) {
      setPin(loc);
      setPinName(null); // hand-picked position has no address label
    }
  };

  const handleSave = () => {
    const coordsUnchanged = initial && pin && initial.lat === pin.lat && initial.lng === pin.lng;
    const nameChanged = (pinName ?? null) !== initialName;
    if (pin && (!coordsUnchanged || nameChanged)) {
      // Search results carry a name; a hand-placed pin does not (server + repo
      // clear locationName for a name-less object).
      onPick({ lat: pin.lat, lng: pin.lng, ...(pinName ? { name: pinName } : {}) });
    }
    onClose();
  };

  return (
    <Modal
      visible
      transparent={desktop}
      animationType={desktop ? 'fade' : 'slide'}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={desktop ? styles.scrim : styles.flex}>
        <View
          style={
            desktop ? styles.panel : [styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]
          }
        >
          <View style={styles.header}>
            <Text style={styles.headerTitle} numberOfLines={1}>{t('location.pickerTitle')}</Text>
            <TouchableOpacity
              style={styles.close}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('expensesDesktop.dialogClose')}
            >
              <Ionicons name="close" size={22} color={theme.colors.textPrimary} />
            </TouchableOpacity>
          </View>
          {/* Address / place search */}
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={18} color={theme.colors.textTertiary} />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={t('location.searchPlaceholder')}
              placeholderTextColor={theme.colors.textTertiary}
              autoCorrect={false}
              returnKeyType="search"
            />
            {searching && <ActivityIndicator size="small" color={theme.colors.primary} />}
            {!searching && query.length > 0 && (
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.clear')} onPress={() => setQuery('')}>
                <Ionicons name="close-circle" size={18} color={theme.colors.textTertiary} />
              </TouchableOpacity>
            )}
          </View>

          {showRecents && (
            <View style={styles.resultsCard}>
              <Text style={styles.resultsHeader}>{t('location.recentSearches')}</Text>
              {recents.map((r, i) => (
                <TouchableOpacity
                  key={`recent-${r.name}-${i}`}
                  style={[styles.resultRow, i < recents.length - 1 && styles.resultDivider]}
                  onPress={() => selectResult(r)}
                >
                  <Ionicons name="time-outline" size={18} color={theme.colors.textTertiary} />
                  <Text style={styles.resultText} numberOfLines={2}>{r.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {isSearching && (searchRows.length > 0 || !searching) && (
            <View style={styles.resultsCard}>
              {searchRows.length === 0 && !searching ? (
                <Text style={styles.resultEmpty}>{t('location.searchNoResults')}</Text>
              ) : (
                searchRows.map((r, i) => (
                  <TouchableOpacity
                    key={`${r.lat},${r.lng},${i}`}
                    style={[styles.resultRow, i < searchRows.length - 1 && styles.resultDivider]}
                    onPress={() => selectResult(r)}
                  >
                    <Ionicons
                      name={r.recent ? 'time-outline' : 'location-outline'}
                      size={18}
                      color={r.recent ? theme.colors.textTertiary : theme.colors.primary}
                    />
                    <Text style={styles.resultText} numberOfLines={2}>{r.name}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}

          <ExpenseMapView
            picker
            pickerPin={pin}
            onMapPress={(lat, lng) => {
              setPin({ lat, lng });
              setPinName(null);
            }}
            center={
              pin
                ? { lat: pin.lat, lng: pin.lng, zoom: 15 }
                : myLocation
                  ? { lat: myLocation.lat, lng: myLocation.lng, zoom: 14 }
                  : { lat: 50, lng: 15, zoom: 4 }
            }
            style={styles.map}
          />
          <Text style={styles.hint}>{t('location.tapToPlace')}</Text>
          <View style={styles.footer}>
            <TouchableOpacity style={styles.secondaryButton} onPress={handleMyLocation}>
              <Ionicons name="locate-outline" size={18} color={theme.colors.primary} />
              <Text style={styles.secondaryButtonText}>{t('location.myLocation')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.primaryButton, !pin && styles.primaryButtonDisabled]}
              onPress={handleSave}
              disabled={!pin}
            >
              <Text style={styles.primaryButtonText}>{t('common.save')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: Theme) => ({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: theme.colors.background },
  scrim: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    padding: theme.spacing[6],
    backgroundColor: theme.colors.overlay,
  },
  // No `flex` here: on web `flex: 0` means a zero basis and collapses the height.
  panel: {
    backgroundColor: theme.colors.background,
    width: '90%' as const,
    maxWidth: 680,
    height: '85%' as const,
    borderRadius: theme.borderRadius.xl,
    overflow: 'hidden' as const,
  },
  header: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingLeft: theme.spacing[4],
    paddingRight: theme.spacing[2],
    minHeight: 56,
  },
  headerTitle: { ...theme.textStyles.h3, color: theme.colors.textPrimary, flex: 1 },
  close: { width: 44, height: 44, alignItems: 'center' as const, justifyContent: 'center' as const },
  map: { flex: 1 },
  searchBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    marginHorizontal: theme.spacing[4],
    marginTop: theme.spacing[3],
    marginBottom: theme.spacing[2],
    paddingHorizontal: theme.spacing[3.5],
    paddingVertical: theme.spacing[2.5],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  searchInput: {
    flex: 1,
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    padding: 0,
  },
  resultsCard: {
    marginHorizontal: theme.spacing[4],
    marginBottom: theme.spacing[2],
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden' as const,
  },
  resultsHeader: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
    paddingHorizontal: theme.spacing[3.5],
    paddingTop: theme.spacing[2.5],
    paddingBottom: theme.spacing[1],
  },
  resultRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    paddingHorizontal: theme.spacing[3.5],
    paddingVertical: theme.spacing[3],
  },
  resultDivider: { borderBottomWidth: 1, borderBottomColor: theme.colors.divider },
  resultText: { ...theme.textStyles.bodySm, color: theme.colors.textPrimary, flex: 1 },
  resultEmpty: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
    padding: theme.spacing[3.5],
  },
  hint: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textSecondary,
    textAlign: 'center' as const,
    paddingVertical: theme.spacing[2],
  },
  footer: {
    flexDirection: 'row' as const,
    gap: theme.spacing[3],
    padding: theme.spacing[4],
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[1.5],
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  secondaryButtonText: { ...theme.textStyles.body, color: theme.colors.primary, fontFamily: fontFamilies.semiBold },
  primaryButton: {
    flex: 1,
    alignItems: 'center' as const,
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.primary,
  },
  primaryButtonDisabled: { opacity: 0.5 },
  primaryButtonText: { ...theme.textStyles.body, color: theme.colors.textInverse, fontFamily: fontFamilies.semiBold },
});
