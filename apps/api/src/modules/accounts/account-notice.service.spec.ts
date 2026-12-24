import { AccountNoticeService } from './account-notice.service';
import { ACCOUNT_NOTICE_LANGS, accountNoticeCopy } from './account-notice-i18n';

describe('AccountNoticeService', () => {
  const member = (id: string, language = 'en') => ({
    user: { id, email: `${id}@example.com`, language, timezone: 'Europe/Warsaw' },
  });

  const make = (members: unknown[]) => {
    const prisma = {
      accountMember: { findMany: jest.fn().mockResolvedValue(members) },
      account: { findUnique: jest.fn().mockResolvedValue({ name: 'Family' }) },
      user: { findUnique: jest.fn().mockResolvedValue({ name: 'Anna' }) },
    };
    const mail = { sendAccountNoticeEmail: jest.fn().mockResolvedValue(true) };
    const push = { sendToUser: jest.fn().mockResolvedValue(true) };
    return { service: new AccountNoticeService(prisma as never, mail as never, push as never), prisma, mail, push };
  };

  it('tells every member except the actor, with the restore date', async () => {
    const { service, prisma, mail, push } = make([member('u2'), member('u3', 'pl')]);

    await service.notify('deleted', 'a1', 'u1', new Date('2027-01-23T12:00:00Z'));

    expect(prisma.accountMember.findMany.mock.calls[0][0].where).toEqual({ accountId: 'a1', userId: { not: 'u1' } });
    expect(push.sendToUser).toHaveBeenCalledTimes(2);
    expect(mail.sendAccountNoticeEmail).toHaveBeenCalledTimes(2);
    expect(mail.sendAccountNoticeEmail.mock.calls[0][0].body).toContain('January 23, 2027');
    expect(push.sendToUser.mock.calls[0][4]).toBe('account_deleted');
  });

  it('keeps going when one send fails', async () => {
    const { service, mail, push } = make([member('u2'), member('u3')]);
    push.sendToUser.mockRejectedValueOnce(new Error('expo down'));

    await service.notify('restored', 'a1', 'u1');

    expect(mail.sendAccountNoticeEmail).toHaveBeenCalledTimes(2);
    expect(push.sendToUser).toHaveBeenCalledTimes(2);
  });

  it('has copy for all 11 app languages', () => {
    expect([...ACCOUNT_NOTICE_LANGS].sort()).toEqual(['be', 'br', 'de', 'en', 'es', 'fr', 'nl', 'pl', 'pt', 'ru', 'ua']);
    for (const lang of ACCOUNT_NOTICE_LANGS) {
      const { body } = accountNoticeCopy(lang).deleted({ owner: 'O', account: 'A', date: 'D' });
      expect(body).toContain('A');
      expect(body).toContain('D');
    }
  });
});
