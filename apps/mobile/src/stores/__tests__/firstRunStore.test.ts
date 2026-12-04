import { resolveSeen } from '../firstRunStore';

/**
 * The pure reader behind `firstRunStore`'s persisted `seen` flag.
 *
 * Every test names the single production change that would make it fail. A
 * test that cannot be broken by a named one-line edit pins nothing — this
 * project has shipped one that passed against a deliberately broken
 * implementation — so if a case here has no such note, delete it.
 *
 * It takes a `read` function precisely so MMKV never loads here.
 */

/** A store where only the given key has been written. */
const only = (key: string, value: string) => (k: string) => (k === key ? value : undefined);

describe('resolveSeen', () => {
  it('reads only its own `seen` key', () => {
    // Breaks if: the key constant changes or the comparison reads another key.
    // `seen` gates the whole first-run state, so reading the wrong key would
    // show onboarding to an established user (or hide it from a new one).
    expect(resolveSeen(only('seen', 'true'))).toBe(true);
    expect(resolveSeen(only('other', 'true'))).toBe(false);
  });
});
