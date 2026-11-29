import { TelegramBotService } from '../telegram-bot.service';

describe('TelegramBotService.sendChartPhoto', () => {
  it('sends the caption HTML-escaped', async () => {
    const sendPhoto = jest.fn().mockResolvedValue(undefined);
    const svc = Object.create(TelegramBotService.prototype) as any;
    svc.bot = { telegram: { sendPhoto } };
    await svc.sendChartPhoto('1', Buffer.from('x'), 'a <b> & c', { inline_keyboard: [] });
    expect(sendPhoto.mock.calls[0][2].caption).toBe('a &lt;b&gt; &amp; c');
  });
});
