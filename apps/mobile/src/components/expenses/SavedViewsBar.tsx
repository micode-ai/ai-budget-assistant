import React, { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { useSubscriptionStore } from '@/stores/subscriptionStore';
import { savedViewScopeKey, useSavedViewStore } from '@/stores/savedViewStore';
import { useContextHintStore } from '@/stores/contextHintStore';
import { showAlert } from '@/utils/alert';
import { viewMatches, isEmptyView, narrowsBeyondPeriod, type SavedView, type SavedViewSnapshot, type ScreenFilterState } from '@/features/expenses/savedViews';
import { fontFamilies } from '@/theme/typography';
import { ContextHint } from '@/components/shared/ContextHint';
import { savedFilterHint, snapshotSubject } from '@/features/contextHints/savedFilterHint';
import { selectHint } from '@/features/contextHints/selectHint';
import { useHintSilence } from '@/features/contextHints/useHintSilence';
import type { SavedFilterVisit } from '@/features/contextHints/useSavedFilterHint';

interface Props {
  /** Live filter state of the host screen (phone or desktop). */
  state: ScreenFilterState;
  snapshot: SavedViewSnapshot;
  onApply: (view: SavedView) => void;
  /**
   * H14's visit memory (`useSavedFilterHint`, called by the host screen). Absent = no H14 here.
   */
  filterVisit?: SavedFilterVisit;
  /** Another slot of the screen draws its hint first (`pickScreenSlot`) — H14 stays hidden. */
  hintSuppressed?: boolean;
  /** Reports whether H14 would draw (before `hintSuppressed`), for the screen's `pickScreenSlot`. */
  onHintShown?: (shown: boolean) => void;
  /**
   * When given, H14's card is NOT drawn inside the bar: it is handed up as a node for the host
   * to place below the filter controls. Drawn here it sits above the facet rail / filter chips and
   * shifts them the instant a filter is ticked, so the user's next tap lands on the wrong row
   * (ABA-929). `null` = no hint to draw.
   */
  onHintNode?: (node: ReactNode | null) => void;
  /** Phone: offer saving only once something beyond the period is filtered, so no row is spent on it. */
  saveOnlyWhenNarrowed?: boolean;
  /** Desktop: takes only its own width, to share one row with the other filters (the host pads it). */
  inline?: boolean;
}

/**
 * One-tap saved views above the transaction list. Shared by the phone screen and
 * the desktop screen; both own the actual filter state and pass `onApply`.
 * Tap = apply, long-press = rename / delete. Saving uses an inline name field
 * (Alert.prompt is iOS-only).
 */
export function SavedViewsBar({ state, snapshot, onApply, filterVisit, hintSuppressed = false, onHintShown, onHintNode, saveOnlyWhenNarrowed = false, inline = false }: Props) {
  const { t } = useTranslation();
  const theme = useTheme();
  const userId = useAuthStore((s) => s.user?.id);
  const accountId = useAccountStore((s) => s.currentAccountId);
  const isPro = useSubscriptionStore((s) => s.isPro());
  const { views, scopeKey, setScope, saveView, renameView, deleteView } = useSavedViewStore();
  const [editing, setEditing] = useState<{ mode: 'save' } | { mode: 'rename'; id: string } | null>(null);
  const [name, setName] = useState('');
  // The H14 subject the open save field was started from (its action), if any.
  const [hintSaveSubject, setHintSaveSubject] = useState<string | null>(null);
  const dismissed = useContextHintStore((s) => s.dismissed);
  const silence = useHintSilence();

  useEffect(() => {
    setScope(userId, accountId);
  }, [userId, accountId, setScope]);

  // H14: decided only once the views loaded are this account's own.
  const viewsReady = scopeKey !== null && scopeKey === savedViewScopeKey(userId, accountId);
  const hint = useMemo(() => {
    if (!filterVisit || !viewsReady) return null;
    const c = savedFilterHint({
      current: state,
      previousVisit: filterVisit.previousVisit,
      changedThisVisit: filterVisit.changedThisVisit,
      views,
      isPro,
    });
    return c ? selectHint([c], dismissed, silence) : null;
  }, [filterVisit, viewsReady, state, views, isPro, dismissed, silence]);
  // While the save field it opened is up, the slot still counts as this screen's hint.
  const hintWouldShow = hint !== null && (editing === null || hintSaveSubject !== null);
  useEffect(() => {
    onHintShown?.(hintWouldShow);
  }, [onHintShown, hintWouldShow]);
  useEffect(() => () => onHintShown?.(false), [onHintShown]);
  const showHint = hintWouldShow && editing === null && !hintSuppressed;

  // The hint's action reads through a ref so the handed-up node stays referentially stable
  // (a fresh node per render would loop host -> bar -> host).
  const hintActionRef = useRef<() => void>(() => {});
  hintActionRef.current = () => {
    if (hint) startSave(hint.subject);
  };
  const hintSubject = hint ? hint.subject : null;
  const hintNode = useMemo<ReactNode | null>(() => {
    if (!showHint || hintSubject === null) return null;
    return (
      <ContextHint
        text={t('contextHints.saveFilterView')}
        actionLabel={t('contextHints.saveFilterViewAction')}
        onAction={() => hintActionRef.current()}
        onDismiss={() => useContextHintStore.getState().dismiss('saveFilterView', hintSubject)}
      />
    );
  }, [showHint, hintSubject, t]);
  useEffect(() => {
    onHintNode?.(hintNode);
  }, [onHintNode, hintNode]);
  useEffect(() => () => onHintNode?.(null), [onHintNode]);

  const canSaveCurrent = saveOnlyWhenNarrowed ? narrowsBeyondPeriod(snapshot) : !isEmptyView(snapshot);
  if (views.length === 0 && !canSaveCurrent && !editing) return null;

  const commit = () => {
    if (!editing) return;
    if (editing.mode === 'save') {
      const r = saveView(name, snapshot, isPro);
      if (r === 'limit_reached') showAlert(t('savedViews.title'), t('savedViews.limitFree'));
      // The filter is a view now: H14 about it is done.
      if (r === 'ok' && hintSaveSubject) useContextHintStore.getState().dismiss('saveFilterView', hintSaveSubject);
    } else {
      renameView(editing.id, name);
    }
    setEditing(null);
    setName('');
    setHintSaveSubject(null);
  };

  const startSave = (fromHint: string | null) => {
    setName('');
    setHintSaveSubject(fromHint);
    setEditing({ mode: 'save' });
  };

  const openMenu = (v: SavedView) =>
    showAlert(v.name, undefined, [
      { text: t('savedViews.rename'), onPress: () => { setName(v.name); setEditing({ mode: 'rename', id: v.id }); } },
      { text: t('savedViews.delete'), style: 'destructive', onPress: () => deleteView(v.id) },
      { text: t('common.cancel'), style: 'cancel' },
    ]);

  return (
    <View style={[styles.wrap, inline && styles.wrapInline]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={inline && styles.scrollInline}
        contentContainerStyle={[styles.row, inline && styles.rowInline]}
      >
        {views.map((v) => {
          const active = viewMatches(v, state);
          return (
            <Pressable
              key={v.id}
              accessibilityRole="button"
              accessibilityLabel={v.name}
              onPress={() => onApply(v)}
              onLongPress={() => openMenu(v)}
              style={[
                styles.chip,
                { backgroundColor: theme.colors.surfaceSecondary, borderColor: theme.colors.borderLight },
                active && { backgroundColor: theme.colors.primaryLight, borderColor: theme.colors.primary },
              ]}
            >
              <Ionicons name="bookmark-outline" size={13} color={active ? theme.colors.primary : theme.colors.textTertiary} />
              <Text style={[styles.chipText, { color: active ? theme.colors.primary : theme.colors.textSecondary }]} numberOfLines={1}>
                {v.name}
              </Text>
            </Pressable>
          );
        })}
        {canSaveCurrent && !editing && (
          <Pressable
            accessibilityRole="button"
            onPress={() => startSave(showHint && hint ? snapshotSubject(snapshot) : null)}
            style={[styles.chip, { borderColor: theme.colors.primary, borderStyle: 'dashed' }]}
          >
            <Ionicons name="add" size={14} color={theme.colors.primary} />
            <Text style={[styles.chipText, { color: theme.colors.primary }]}>{t('savedViews.save')}</Text>
          </Pressable>
        )}
      </ScrollView>
      {showHint && hint && !onHintNode && (
        <View style={styles.hint}>
          <ContextHint
            text={t('contextHints.saveFilterView')}
            actionLabel={t('contextHints.saveFilterViewAction')}
            onAction={() => startSave(hint.subject)}
            onDismiss={() => useContextHintStore.getState().dismiss('saveFilterView', hint.subject)}
          />
        </View>
      )}
      {editing && (
        <View style={[styles.editRow, inline && styles.editRowInline]}>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            onSubmitEditing={commit}
            maxLength={40}
            placeholder={t('savedViews.namePlaceholder')}
            placeholderTextColor={theme.colors.textTertiary}
            style={[styles.input, { color: theme.colors.textPrimary, borderColor: theme.colors.borderLight, backgroundColor: theme.colors.surfaceSecondary }]}
          />
          <Pressable accessibilityLabel={t('common.save')} onPress={commit} accessibilityRole="button" style={styles.iconBtn}>
            <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
          </Pressable>
          <Pressable accessibilityLabel={t('a11y.close')} onPress={() => { setEditing(null); setHintSaveSubject(null); }} accessibilityRole="button" style={styles.iconBtn}>
            <Ionicons name="close" size={20} color={theme.colors.textTertiary} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 4 },
  wrapInline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, maxWidth: '100%' },
  scrollInline: { flexGrow: 0, flexShrink: 1 },
  rowInline: { paddingHorizontal: 0 },
  editRowInline: { width: 300, paddingHorizontal: 0, paddingTop: 0 },
  row: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, maxWidth: 200 },
  chipText: { fontSize: 13, fontFamily: fontFamilies.medium },
  editRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 6, gap: 4 },
  input: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontFamily: fontFamilies.regular, fontSize: 14 },
  iconBtn: { padding: 6 },
  hint: { paddingHorizontal: 16, paddingTop: 6 },
});
