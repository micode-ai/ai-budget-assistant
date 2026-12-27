import { buildReceiptSystemPrompt, buildReceiptUserText, stripUrlsFromText } from './receipt-prompt.util';

describe('receipt prompt structure (cacheable prefix)', () => {
  const ctx = (todayIso: string, language: string) => ({ todayIso, language });

  it('system prompt is identical across requests and carries no per-request data', () => {
    const a = buildReceiptSystemPrompt();
    const b = buildReceiptSystemPrompt();
    expect(a).toBe(b);
    expect(a).not.toMatch(/Today's date: \d{4}/);
    expect(a).toContain('canonicalName rules');
  });

  it('user text carries date, language, categories, receipt text and note', () => {
    const t = buildReceiptUserText('Food, Fuel', 'text', ctx('2026-10-01', 'pl'), 'my note', 'RECEIPT BODY');
    expect(t).toContain('2026-10-01');
    expect(t).toContain('"pl"');
    expect(t).toContain('Food, Fuel');
    expect(t).toContain('RECEIPT BODY');
    expect(t).toContain('User note about this receipt: "my note"');
  });
});

describe('stripUrlsFromText', () => {
  it('leaves URL-free text untouched', () => {
    expect(stripUrlsFromText('Mleko 3,20 zł')).toBe('Mleko 3,20 zł');
  });
});
