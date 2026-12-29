import * as fs from 'fs';
import * as path from 'path';
import {
  TEXT_SIZE_MULTIPLIER, MAX_COMBINED_TEXT_SCALE, maxOsFontScaleFor, scaleTextStyle, isTextSizeLevel,
} from '../textScale';

describe('textScale', () => {
  it('default leaves a style untouched', () => {
    const s = { fontSize: 15, lineHeight: 20 };
    expect(scaleTextStyle(s, 'default')).toBe(s);
  });

  it('scales fontSize and explicit lineHeight together', () => {
    const out = scaleTextStyle({ fontSize: 10, lineHeight: 14, color: 'red' }, 'xlarge')!;
    expect(out.fontSize).toBe(13);
    expect(out.lineHeight).toBe(18.2);
    expect(out.color).toBe('red');
  });

  it('keeps OS scale x in-app multiplier within the cap', () => {
    for (const lvl of ['default', 'large', 'xlarge'] as const) {
      expect(maxOsFontScaleFor(lvl) * TEXT_SIZE_MULTIPLIER[lvl]).toBeLessThanOrEqual(MAX_COMBINED_TEXT_SCALE + 1e-9);
      expect(maxOsFontScaleFor(lvl)).toBeGreaterThanOrEqual(1);
    }
  });

  it('a larger choice never shrinks the text of a large OS scale', () => {
    const os = 1.8;
    for (const lvl of ['large', 'xlarge'] as const) {
      expect(Math.min(os, maxOsFontScaleFor(lvl, os)) * TEXT_SIZE_MULTIPLIER[lvl]).toBeGreaterThanOrEqual(os - 1e-9);
    }
  });

  it('validates stored values', () => {
    expect(isTextSizeLevel('large')).toBe(true);
    expect(isTextSizeLevel('huge')).toBe(false);
  });

  it('the multiplier is applied where Text is installed, not per component', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'installTextScale.ts'), 'utf8');
    expect(src).toContain('scaleTextStyle');
    const root = path.join(__dirname, '..', '..');
    const offenders: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) { if (e.name !== '__tests__' && e.name !== 'node_modules') walk(p); }
        else if (/\.tsx?$/.test(e.name) && /TEXT_SIZE_MULTIPLIER|scaleTextStyle/.test(fs.readFileSync(p, 'utf8'))) offenders.push(path.relative(root, p).split(path.sep).join('/'));
      }
    };
    walk(root);
    expect(offenders.sort()).toEqual(['theme/installTextScale.ts', 'theme/textScale.ts']);
  });
});
