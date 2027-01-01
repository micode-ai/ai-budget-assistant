/**
 * Raw controls a screen should not build itself (ABA-1128): use the shared
 * `Button` / `IconButton` / `Skeleton`. `Pressable` stays allowed for tappable
 * rows, cards and chips, which have no shared component.
 *
 * `raw-controls-baseline.json` lists the files that did it before the rule.
 * It only shrinks: `rawControlsBaseline.test.ts` fails on an entry that is no
 * longer needed, and nobody adds one.
 */
const baseline = require('./raw-controls-baseline.json');

const ADVICE = {
  TouchableOpacity:
    'Use Button or IconButton from @/components/shared; for a tappable row, card or chip use Pressable.',
  TouchableHighlight:
    'Use Button or IconButton from @/components/shared; for a tappable row, card or chip use Pressable.',
  Button: 'Use Button from @/components/shared/Button.',
  ActivityIndicator:
    'Use Skeleton for loading content, or the loading prop of Button, from @/components/shared.',
};

/** The shared components themselves. */
const PRIMITIVES = ['src/components/shared/Button.tsx', 'src/components/shared/IconButton.tsx'];

// `no-restricted-imports` is no use here: ESLint 8 keeps one entry per module, so only the last name
// would be checked.
const restrict = (allowed = []) => ({
  'no-restricted-syntax': [
    'error',
    ...Object.entries(ADVICE)
      .filter(([name]) => !allowed.includes(name))
      .map(([name, advice]) => ({
        selector: `ImportDeclaration[source.value='react-native'] > ImportSpecifier[imported.name='${name}']`,
        message: `Raw ${name}. ${advice}`,
      })),
  ],
});

// Route names hold glob characters: `app/expense/[id].tsx` would match a one-letter name.
const toGlob = (file) => file.replace(/[[\]()]/g, '?');

const groups = new Map();
for (const [file, names] of Object.entries(baseline)) {
  const key = names.join(',');
  if (!groups.has(key)) groups.set(key, { names, files: [] });
  groups.get(key).files.push(toGlob(file));
}

module.exports = {
  ADVICE,
  rules: restrict(),
  overrides: [
    { files: PRIMITIVES, rules: { 'no-restricted-syntax': 'off' } },
    ...[...groups.values()].map(({ names, files }) => ({ files, rules: restrict(names) })),
  ],
};
