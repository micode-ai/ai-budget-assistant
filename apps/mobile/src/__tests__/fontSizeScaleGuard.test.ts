/**
 * ABA-897 guard: a literal `fontSize` is one of FONT_SIZE_STEPS.
 *
 * The app had drifted to 24 distinct sizes, several used once (17, 19, 21, 34,
 * 40, 64). The steps are the named scale plus the in-between sizes the app uses
 * at volume (9, 10, 12, 14, 22); everything else was snapped. A computed size
 * (`size * 0.8`, a prop) is not checked. Android home-screen widgets have their
 * own renderer and are skipped, as in the font-family guard.
 */
import * as fs from 'fs';
import * as ts from 'typescript';
import { FONT_SIZE_STEPS } from '../theme/typography';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { listFiles, ROOT } = require('../../scripts/font-family-codemod.js');

function literalSizes(file: string): { size: number; line: number }[] {
  const text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: { size: number; line: number }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isPropertyAssignment(node) && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) && node.name.text === 'fontSize') {
      let init: ts.Expression = node.initializer;
      while (ts.isAsExpression(init) || ts.isParenthesizedExpression(init)) init = init.expression;
      if (ts.isNumericLiteral(init)) {
        out.push({ size: Number(init.text), line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1 });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

describe('font size scale guard', () => {
  it('every literal fontSize is a step of the scale', () => {
    const off: string[] = [];
    for (const file of listFiles() as string[]) {
      for (const { size, line } of literalSizes(file)) {
        if (!FONT_SIZE_STEPS.includes(size)) {
          off.push(`${file.slice((ROOT as string).length + 1).split('\\').join('/')}:${line} fontSize ${size}`);
        }
      }
    }
    expect(off).toEqual([]);
  });
});
