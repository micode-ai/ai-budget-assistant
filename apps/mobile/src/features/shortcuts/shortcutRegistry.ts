/**
 * Module-level registry of active desktop-web keyboard shortcuts.
 *
 * Pure and DOM-free on purpose: `useDesktopShortcuts.ts` is the only file
 * that touches `document`, so everything decided here — which combo wins,
 * whether an editable target blocks it — is testable with plain objects, per
 * `docs/contracts/desktop-web-design-language.md`'s "nothing in this repo
 * renders a component in CI" rule.
 *
 * A screen registers its own bindings while mounted and unregisters on
 * unmount (`useDesktopShortcut`, in the hook file) — "screens register/
 * unregister their own key actions on focus", per the product idea's sketch
 * — rather than one god switch statement enumerating every screen's keys.
 */

export interface ShortcutRegistration {
  id: number;
  combo: string;
  handler: (event: ShortcutHandlerEvent) => void;
  /** Human-readable label for the `?` help overlay. Omitted for a binding
   *  that shouldn't be advertised (there are none today, but the shape
   *  allows one later without a second registration mechanism). */
  description?: string;
  /** When true, this binding still fires even while the keyboard focus is
   *  inside a text input/textarea/contenteditable node. Defaults to false —
   *  see `isEditableTarget` in `shortcutCombo.ts`. */
  allowInInput: boolean;
  /** When true, this binding still fires while a shortcut scope opened after it is active (see
   *  `openShortcutScope`). Only the shell's command-palette combo uses it, so a second Ctrl/Cmd+K
   *  inside the palette is still swallowed rather than reaching the browser. */
  aboveScopes?: boolean;
}

/** The subset of a real `KeyboardEvent` a registered handler receives. */
export interface ShortcutHandlerEvent {
  preventDefault: () => void;
}

let nextId = 1;
// Reassigned (never mutated in place) on every register/unregister so
// `useSyncExternalStore`'s snapshot equality check works correctly for the
// help overlay — see `useRegisteredShortcuts` in the hook file.
let registrations: ShortcutRegistration[] = [];
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function registerShortcut(
  registration: Omit<ShortcutRegistration, 'id'>
): number {
  const id = nextId++;
  registrations = [...registrations, { ...registration, id }];
  notify();
  return id;
}

export function unregisterShortcut(id: number): void {
  registrations = registrations.filter((r) => r.id !== id);
  notify();
}

// Floors of the open shortcut scopes, innermost last. A scope's floor is the first id registered
// after it opened: only registrations at or above the innermost floor resolve while it is open.
let scopes: { token: number; floor: number }[] = [];
let nextScopeToken = 1;

/**
 * Open a shortcut scope — for an overlay (the command palette) that must swallow every key the
 * screens behind it bound. Unlike the editable-target block, this holds wherever focus is inside
 * the overlay (a focused row too, where `Enter` would otherwise also open the table row behind
 * it). Bindings registered after the scope opened, and `aboveScopes` ones, still resolve. Returns
 * the close function; calling it twice is harmless. `Esc` is untouched: it is RN `Modal`'s own,
 * never a registered binding.
 */
export function openShortcutScope(): () => void {
  const token = nextScopeToken++;
  scopes = [...scopes, { token, floor: nextId }];
  return () => {
    scopes = scopes.filter((scope) => scope.token !== token);
  };
}

export function subscribeShortcuts(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getShortcutSnapshot(): ShortcutRegistration[] {
  return registrations;
}

/**
 * Decide which registration (if any) should fire for a normalized combo.
 *
 * **Most-recently-registered wins** — the last entry in the array with a
 * matching combo, searched from the end. This is what lets a dialog mounted
 * on top of a screen "win" a combo the screen behind it also registered,
 * with no explicit priority system: mount order already reflects what's on
 * top, since a dialog mounts after the screen that opened it.
 *
 * **An editable target blocks the match outright — it does not fall through
 * to an older registration of the same combo.** Typing `n` while naming a
 * category must type an "n", never silently trigger some OTHER screen's `n`
 * binding underneath the one that's blocked.
 */
export function resolveShortcutHandler(
  combo: string,
  isInputTarget: boolean,
  regs: ShortcutRegistration[] = registrations
): ShortcutRegistration | null {
  const floor = scopes.length > 0 ? scopes[scopes.length - 1].floor : 0;
  for (let i = regs.length - 1; i >= 0; i--) {
    const reg = regs[i];
    if (reg.combo !== combo) continue;
    // Behind an open scope: as if it were not registered at all.
    if (reg.id < floor && !reg.aboveScopes) continue;
    if (isInputTarget && !reg.allowInInput) return null;
    return reg;
  }
  return null;
}

/**
 * Which listener phase handles an event. react-native-web's `TextInput` calls `stopPropagation()`
 * in its own keydown handler, so a key typed in one never bubbles to `document`: an `allowInInput`
 * binding (Ctrl/Cmd+K) could never fire from it. So an editable target is resolved in the CAPTURE
 * phase, before RN-web sees the event; everything else stays in the BUBBLE phase, so a row handler
 * that stops propagation (the transactions table) still wins as before. Each event is resolved in
 * exactly one phase, so nothing fires twice.
 */
export function resolveShortcutForPhase(
  combo: string,
  isInputTarget: boolean,
  phase: 'capture' | 'bubble',
  regs: ShortcutRegistration[] = registrations
): ShortcutRegistration | null {
  if ((phase === 'capture') !== isInputTarget) return null;
  return resolveShortcutHandler(combo, isInputTarget, regs);
}

/** Test-only: clears every registration between suites so one test's
 *  `registerShortcut` calls can't leak into the next. Not used by app code. */
export function __resetShortcutRegistryForTests(): void {
  registrations = [];
  nextId = 1;
  scopes = [];
  nextScopeToken = 1;
}
