import * as iconv from 'iconv-lite';
import { decodeCsvBuffer } from './encoding';

describe('decodeCsvBuffer', () => {
  it('decodes UTF-8 with BOM', () => {
    const buf = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('Data;Kwota\nĄĆĘ;1,00', 'utf-8')]);
    expect(decodeCsvBuffer(buf)).toBe('Data;Kwota\nĄĆĘ;1,00');
  });

  it('decodes UTF-8 without BOM', () => {
    const buf = Buffer.from('Data;Kwota\nĄĆĘ;1,00', 'utf-8');
    expect(decodeCsvBuffer(buf)).toBe('Data;Kwota\nĄĆĘ;1,00');
  });

  it('decodes Windows-1250 fallback', () => {
    const text = 'Data;Kwota\nĄĆĘ;1,00';
    const buf = iconv.encode(text, 'windows-1250');
    expect(decodeCsvBuffer(buf)).toBe(text);
  });

  it('decodes a Windows-1251 Cyrillic file (a Privat24 statement re-saved by Excel)', () => {
    const text = 'Дата;Категорія;Опис операції;Сума в валюті картки\n01.02.2026;Супермаркети;Сільпо;-120,50';
    expect(decodeCsvBuffer(iconv.encode(text, 'windows-1251'))).toBe(text);
  });

  it('keeps a Polish Windows-1250 file with many diacritics on Windows-1250', () => {
    // `żółć` is four diacritics in a row — four Cyrillic letters under 1251.
    const text = 'Data;Opis;Kwota\nŻÓŁĆ żółć Zażółć gęślą jaźń;-1,00\nŻÓŁTY żółwia źdźbło łódź ćma;2,00\nPączki Świętokrzyskie;3,00';
    expect(decodeCsvBuffer(iconv.encode(text, 'windows-1250'))).toBe(text);
  });

  it('keeps a German Latin-1 file on Windows-1250', () => {
    const text = 'Buchungstag;Auftraggeber / Begünstigter;Betrag (EUR)\n01.02.2026;Bäckerei Müller Größe Straße;-3,50';
    expect(decodeCsvBuffer(iconv.encode(text, 'latin1'))).toBe(text);
  });

  it('honors explicit encoding override', () => {
    const buf = iconv.encode('Test;Łań', 'windows-1250');
    expect(decodeCsvBuffer(buf, 'windows-1250')).toBe('Test;Łań');
  });

  it('does not throw on all-zero bytes', () => {
    const buf = Buffer.from([0x00, 0x00]);
    expect(() => decodeCsvBuffer(buf)).not.toThrow();
  });
});
