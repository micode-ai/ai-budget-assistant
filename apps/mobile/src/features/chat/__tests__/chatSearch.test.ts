import { buildSnippet, splitHighlight } from '../chatSearch';

jest.mock('@/services/ai.api', () => ({ aiApi: {} }));
jest.mock('@/db/chatRepository', () => ({ searchMessages: jest.fn(), CHAT_SEARCH_MIN_LENGTH: 2 }));

describe('chatSearch helpers', () => {
  it('builds a snippet around the match', () => {
    const s = buildSnippet('a'.repeat(100) + ' Dentist ' + 'b'.repeat(100), 'dentist');
    expect(s).toContain('Dentist');
    expect(s.startsWith('…')).toBe(true);
  });
  it('splits for highlight', () => {
    expect(splitHighlight('visit Dentist today', 'dentist')).toEqual(['visit ', 'Dentist', ' today']);
    expect(splitHighlight('nothing', 'zz')).toEqual(['nothing', '', '']);
  });
});
