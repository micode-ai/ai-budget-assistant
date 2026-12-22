const mockCreate = jest.fn();
jest.mock('openai', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({ audio: { transcriptions: { create: mockCreate } } })),
}));

import { WhisperService } from './whisper.service';

describe('WhisperService', () => {
  const service = new WhisperService({ get: () => 'test-key' } as never);
  const ogg = Buffer.from('OggS' + '\0'.repeat(20));

  beforeEach(() => {
    mockCreate.mockReset().mockResolvedValue({
      text: 'Кава 45 гривень',
      languages: [{ code: 'uk' }],
      usage: { type: 'duration', seconds: 3 },
    });
  });

  it('calls gpt-transcribe without verbose_json, which it rejects', async () => {
    await expect(service.transcribe(ogg)).resolves.toEqual({ text: 'Кава 45 гривень', language: 'uk', duration: 3 });
    const request = mockCreate.mock.calls[0][0];
    expect(request.model).toBe('gpt-transcribe');
    expect(request.prompt).toContain('digits');
    expect(request).not.toHaveProperty('response_format');
    expect(request.language).toBeUndefined();
    expect(request.file.name).toBe('audio.ogg');
  });

  it.each([['ua', 'uk'], ['br', 'pt'], ['pl', 'pl']])('sends locale %s as language %s', async (locale, iso) => {
    await service.transcribe(ogg, locale);
    expect(mockCreate.mock.calls[0][0].language).toBe(iso);
  });

  it('falls back when the response has no language or usage', async () => {
    mockCreate.mockResolvedValue({ text: '' });
    await expect(service.transcribe(ogg, 'ua')).resolves.toEqual({ text: '', language: 'uk', duration: 0 });
  });
});
