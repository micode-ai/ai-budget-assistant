import { ConfigService } from '@nestjs/config';
import { TtsService, OpenAISpeechLike } from '../tts.service';

const TEXT = 'Wydałeś 1 284,50 zł, o 12% mniej.';
const config = (key?: string) => ({ get: () => key }) as unknown as ConfigService;
const reply = (transcript: string, finish_reason = 'stop') => ({
  choices: [{ finish_reason, message: { audio: { data: Buffer.from('OggS-audio').toString('base64'), transcript } } }],
});

function make(...replies: unknown[]) {
  const create = jest.fn();
  replies.forEach((r) => (r instanceof Error ? create.mockRejectedValueOnce(r) : create.mockResolvedValueOnce(r)));
  const service = new TtsService(config('key'), { chat: { completions: { create } } } as unknown as OpenAISpeechLike);
  const warn = jest.spyOn((service as any).logger, 'warn').mockImplementation(() => undefined);
  return { service, create, warn };
}

describe('TtsService', () => {
  it('returns the opus bytes of a verbatim reading', async () => {
    const { service, create } = make(reply(TEXT));
    expect((await service.synthesize(TEXT, 'pl'))?.toString()).toBe('OggS-audio');
    const args = create.mock.calls[0][0];
    expect(args).toMatchObject({ model: 'gpt-audio-1.5', modalities: ['text', 'audio'], audio: { format: 'opus' } });
    expect(args.messages[1].content).toBe(`<script>${TEXT}</script>`);
  });

  it('ignores spacing, case and punctuation in the transcript', async () => {
    const { service } = make(reply('wydałeś 1284,50 zł — o 12% mniej'));
    expect(await service.synthesize(TEXT, 'pl')).not.toBeNull();
  });

  it('retries once when a figure is misread, then uses the good reading', async () => {
    const { service, create } = make(reply('Wydałeś 1 248,50 zł, o 12% mniej.'), reply(TEXT));
    expect(await service.synthesize(TEXT, 'pl')).not.toBeNull();
    expect(create).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['a changed figure', reply('Wydałeś 1 248,50 zł, o 12% mniej.')],
    ['a dropped percent sign', reply('Wydałeś 1 284,50 zł, o 12 mniej.')],
    ['an added comment', reply(`${TEXT} Czy mogę jeszcze pomóc?`)],
    ['a cut-off recording', reply(TEXT, 'length')],
    ['no audio', { choices: [{ finish_reason: 'stop', message: {} }] }],
  ])('gives up after two attempts on %s, without logging the text', async (_name, bad) => {
    const { service, create, warn } = make(bad, bad);
    expect(await service.synthesize(TEXT, 'pl')).toBeNull();
    expect(create).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/284|248/);
  });

  it('truncates input to 1500 characters', async () => {
    const { service, create } = make(reply('a'.repeat(1500)));
    expect(await service.synthesize('a'.repeat(2000), 'en')).not.toBeNull();
    expect(create.mock.calls[0][0].messages[1].content).toBe(`<script>${'a'.repeat(1500)}</script>`);
  });

  it('returns null when the call throws', async () => {
    const { service } = make(new Error('boom'));
    expect(await service.synthesize(TEXT, 'pl')).toBeNull();
  });

  it('returns null without an API key', async () => {
    expect(await new TtsService(config()).synthesize(TEXT, 'pl')).toBeNull();
  });
});
