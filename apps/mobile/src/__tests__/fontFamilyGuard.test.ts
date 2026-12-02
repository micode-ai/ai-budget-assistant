/**
 * ABA-894 guard: a text style that sets a font size must also set a Montserrat
 * family. Without one, Android draws the run in Roboto and web in the OS
 * system font, beside Montserrat everywhere else — 642 such styles had piled
 * up before this guard.
 *
 * The rule and its exceptions live in scripts/font-family-codemod.js (shared
 * on purpose): a spread of `theme.textStyles.*` already carries a family, and a
 * size-only style used as an override after another style inherits its base's
 * family. A failure here is fixed by `node scripts/font-family-codemod.js
 * --write`, or by spreading a `textStyles` entry / setting `theme.fonts.*`.
 */
import * as fs from 'fs';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { analyse, listFiles } = require('../../scripts/font-family-codemod.js');

describe('font family guard', () => {
  it('every literal font size comes with a Montserrat family', () => {
    const missing: string[] = [];
    for (const file of listFiles() as string[]) {
      const { edits } = analyse(file, fs.readFileSync(file, 'utf8'));
      for (const e of edits as { where: string }[]) missing.push(e.where);
    }
    expect(missing).toEqual([]);
  });
});
