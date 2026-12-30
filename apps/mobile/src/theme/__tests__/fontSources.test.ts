import fs from 'fs';
import path from 'path';
import { FONT_SOURCES as native } from '../fontSources';
import { FONT_SOURCES as web } from '../fontSources.web';

const MOBILE = path.resolve(__dirname, '../../..');

describe('font sources', () => {
  it('web and native load the same families', () => {
    expect(Object.keys(web).sort()).toEqual(Object.keys(native).sort());
  });

  it('every web font exists in public/ and is a woff2 file', () => {
    for (const { uri } of Object.values(web)) {
      expect(fs.readFileSync(path.join(MOBILE, 'public', uri)).subarray(0, 4).toString('latin1')).toBe('wOF2');
    }
  });

  it('the HTML preloads exactly these fonts', () => {
    const script = fs.readFileSync(path.join(MOBILE, 'scripts/inject-pwa-tags.js'), 'utf8');
    for (const name of Object.keys(web)) expect(script).toContain(`'${name.replace('Montserrat_', '')}'`);
  });
});
