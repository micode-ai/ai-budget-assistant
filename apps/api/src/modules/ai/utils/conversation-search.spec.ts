import { buildSnippet, groupSearchHits, normalizeSearchQuery } from './conversation-search';

describe('conversation-search', () => {
  it('normalizes the query', () => {
    expect(normalizeSearchQuery(' a ')).toBeNull();
    expect(normalizeSearchQuery(undefined)).toBeNull();
    expect(normalizeSearchQuery(' dentist ')).toBe('dentist');
  });

  it('builds a snippet around the match', () => {
    const text = 'x'.repeat(200) + ' Dentist ' + 'y'.repeat(200);
    const s = buildSnippet(text, 'dentist');
    expect(s).toContain('Dentist');
    expect(s.startsWith('…') && s.endsWith('…')).toBe(true);
    expect(s.length).toBeLessThan(160);
  });

  it('groups, caps hits, drops lifecycle roles', () => {
    const d = (n: number) => new Date(2026, 0, n);
    const convs = [
      { id: 'a', title: 'A', isShared: false, updatedAt: d(1) },
      { id: 'b', title: 'B', isShared: true, updatedAt: d(5) },
      { id: 'c', title: 'C', isShared: false, updatedAt: d(9) },
    ];
    const msgs = [1, 2, 3, 4, 5].map((n) => ({
      id: `m${n}`, conversationId: 'a', role: 'assistant', content: 'tea time', createdAt: d(n),
    }));
    msgs.push({ id: 'p', conversationId: 'b', role: 'pending_action', content: 'tea', createdAt: d(1) });
    const out = groupSearchHits(convs, msgs, 'tea');
    expect(out.map((r) => r.conversationId)).toEqual(['a']);
    expect(out[0].hits).toHaveLength(3);
    expect(out[0].hits[0].messageId).toBe('m5');
  });
});
