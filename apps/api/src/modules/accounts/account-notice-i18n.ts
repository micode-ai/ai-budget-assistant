/**
 * Copy for the "a shared account was deleted / restored" push and e-mail, in the app languages
 * keyed by `user.language`, English fallback. Params are raw text; MailService escapes them.
 */
export interface AccountNoticeParams {
  owner: string;
  account: string;
  /** Already formatted; only the deletion notice uses it. */
  date: string;
}

type Notice = (p: AccountNoticeParams) => { title: string; body: string };

const translations: Record<string, { deleted: Notice; restored: Notice }> = {
  en: {
    deleted: ({ owner, account, date }) => ({
      title: 'Shared account deleted',
      body: `${owner} deleted the account “${account}”. Your data is not erased: the owner can restore it until ${date}. If you need anything from it, ask them.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Shared account restored',
      body: `${owner} restored the account “${account}”. You have access to it again.`,
    }),
  },
  pl: {
    deleted: ({ owner, account, date }) => ({
      title: 'Wspólne konto usunięte',
      body: `${owner} usuwa konto „${account}”. Dane nie zostały skasowane: właściciel może przywrócić konto do ${date}. Jeśli czegoś z niego potrzebujesz, poproś właściciela.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Wspólne konto przywrócone',
      body: `Konto „${account}” zostało przywrócone (${owner}). Znów masz do niego dostęp.`,
    }),
  },
  de: {
    deleted: ({ owner, account, date }) => ({
      title: 'Gemeinsames Konto gelöscht',
      body: `${owner} hat das Konto „${account}“ gelöscht. Die Daten sind nicht weg: Bis ${date} kann das Konto wiederhergestellt werden. Wenn du etwas daraus brauchst, frag ${owner}.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Gemeinsames Konto wiederhergestellt',
      body: `${owner} hat das Konto „${account}“ wiederhergestellt. Du hast wieder Zugriff.`,
    }),
  },
  es: {
    deleted: ({ owner, account, date }) => ({
      title: 'Cuenta compartida eliminada',
      body: `${owner} ha eliminado la cuenta «${account}». Los datos no se han borrado: el propietario puede restaurarla hasta el ${date}. Si necesitas algo de ella, pídeselo.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Cuenta compartida restaurada',
      body: `${owner} ha restaurado la cuenta «${account}». Vuelves a tener acceso.`,
    }),
  },
  fr: {
    deleted: ({ owner, account, date }) => ({
      title: 'Compte partagé supprimé',
      body: `${owner} a supprimé le compte « ${account} ». Les données ne sont pas effacées : son propriétaire peut le restaurer jusqu’au ${date}. Si vous avez besoin de quelque chose, demandez-le-lui.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Compte partagé restauré',
      body: `${owner} a restauré le compte « ${account} ». Vous y avez de nouveau accès.`,
    }),
  },
  ru: {
    deleted: ({ owner, account, date }) => ({
      title: 'Общий счёт удалён',
      body: `${owner} удаляет счёт «${account}». Данные не стёрты: владелец может восстановить его до ${date}. Если вам что-то нужно из него, обратитесь к владельцу.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Общий счёт восстановлен',
      body: `Счёт «${account}» восстановлен (${owner}). Доступ к нему снова открыт.`,
    }),
  },
  ua: {
    deleted: ({ owner, account, date }) => ({
      title: 'Спільний рахунок видалено',
      body: `${owner} видаляє рахунок «${account}». Дані не стерті: власник може відновити його до ${date}. Якщо вам щось із нього потрібно, зверніться до власника.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Спільний рахунок відновлено',
      body: `Рахунок «${account}» відновлено (${owner}). Доступ до нього знову відкритий.`,
    }),
  },
  be: {
    deleted: ({ owner, account, date }) => ({
      title: 'Агульны рахунак выдалены',
      body: `${owner} выдаляе рахунак «${account}». Даныя не сцёртыя: уладальнік можа аднавіць яго да ${date}. Калі вам нешта з яго трэба, звярніцеся да ўладальніка.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Агульны рахунак адноўлены',
      body: `Рахунак «${account}» адноўлены (${owner}). Доступ да яго зноў адкрыты.`,
    }),
  },
  nl: {
    deleted: ({ owner, account, date }) => ({
      title: 'Gedeeld account verwijderd',
      body: `${owner} heeft het account ‘${account}’ verwijderd. De gegevens zijn niet gewist: de eigenaar kan het herstellen tot ${date}. Heb je er iets uit nodig, vraag het dan aan de eigenaar.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Gedeeld account hersteld',
      body: `${owner} heeft het account ‘${account}’ hersteld. Je hebt weer toegang.`,
    }),
  },
  pt: {
    deleted: ({ owner, account, date }) => ({
      title: 'Conta partilhada eliminada',
      body: `${owner} eliminou a conta «${account}». Os dados não foram apagados: o proprietário pode restaurá-la até ${date}. Se precisar de algo dela, peça-lhe.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Conta partilhada restaurada',
      body: `${owner} restaurou a conta «${account}». Volta a ter acesso.`,
    }),
  },
  br: {
    deleted: ({ owner, account, date }) => ({
      title: 'Conta compartilhada excluída',
      body: `${owner} excluiu a conta “${account}”. Os dados não foram apagados: o dono pode restaurá-la até ${date}. Se precisar de algo dela, peça a ele.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Conta compartilhada restaurada',
      body: `${owner} restaurou a conta “${account}”. Você tem acesso a ela novamente.`,
    }),
  },
};

export const ACCOUNT_NOTICE_LANGS = Object.keys(translations);

export function accountNoticeCopy(lang: string | null | undefined) {
  return translations[lang ?? 'en'] ?? translations.en;
}
