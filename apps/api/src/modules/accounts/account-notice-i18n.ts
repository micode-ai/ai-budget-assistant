/**
 * Copy for the "a shared account was deleted / restored / archived / unarchived" push and e-mail, in the app languages
 * keyed by `user.language`, English fallback. Params are raw text; MailService escapes them.
 */
export interface AccountNoticeParams {
  owner: string;
  account: string;
  /** Already formatted; only the deletion notice uses it. */
  date: string;
}

type Notice = (p: AccountNoticeParams) => { title: string; body: string };

const translations: Record<string, { deleted: Notice; restored: Notice; archived: Notice; unarchived: Notice }> = {
  en: {
    deleted: ({ owner, account, date }) => ({
      title: 'Shared account deleted',
      body: `${owner} deleted the account “${account}”. Your data is not erased: the owner can restore it until ${date}. If you need anything from it, ask them.`,
    }),
    restored: ({ owner, account }) => ({
      title: 'Shared account restored',
      body: `${owner} restored the account “${account}”. You have access to it again.`,
    }),
    archived: ({ owner, account }) => ({
      title: 'Shared account archived',
      body: `${owner} archived the account “${account}”. You can still open it from the Archived list, but nothing can be added or changed.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Shared account unarchived',
      body: `${owner} took the account “${account}” out of the archive. You can use it again.`,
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
    archived: ({ owner, account }) => ({
      title: 'Wspólne konto zarchiwizowane',
      body: `Konto „${account}” zostało zarchiwizowane (${owner}). Nadal można je otworzyć z listy „Zarchiwizowane”, ale nie można nic dodawać ani zmieniać.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Wspólne konto przywrócone z archiwum',
      body: `Konto „${account}” wróciło z archiwum (${owner}). Znów można z niego korzystać.`,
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
    archived: ({ owner, account }) => ({
      title: 'Gemeinsames Konto archiviert',
      body: `${owner} hat das Konto „${account}“ archiviert. Du kannst es weiterhin unter „Archiviert“ öffnen, aber nichts hinzufügen oder ändern.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Gemeinsames Konto aus dem Archiv geholt',
      body: `${owner} hat das Konto „${account}“ aus dem Archiv geholt. Du kannst es wieder nutzen.`,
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
    archived: ({ owner, account }) => ({
      title: 'Cuenta compartida archivada',
      body: `${owner} ha archivado la cuenta «${account}». Puedes seguir abriéndola desde la lista de archivadas, pero no se puede añadir ni cambiar nada.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Cuenta compartida desarchivada',
      body: `${owner} ha sacado la cuenta «${account}» del archivo. Puedes volver a usarla.`,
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
    archived: ({ owner, account }) => ({
      title: 'Compte partagé archivé',
      body: `${owner} a archivé le compte « ${account} ». Vous pouvez toujours l’ouvrir depuis la liste des comptes archivés, mais rien ne peut être ajouté ni modifié.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Compte partagé désarchivé',
      body: `${owner} a sorti le compte « ${account} » des archives. Vous pouvez de nouveau l’utiliser.`,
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
    archived: ({ owner, account }) => ({
      title: 'Общий счёт в архиве',
      body: `${owner}: счёт «${account}» отправлен в архив. Его по-прежнему можно открыть из списка «Архив», но добавить или изменить ничего нельзя.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Общий счёт возвращён из архива',
      body: `${owner}: счёт «${account}» возвращён из архива. Им снова можно пользоваться.`,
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
    archived: ({ owner, account }) => ({
      title: 'Спільний рахунок в архіві',
      body: `${owner}: рахунок «${account}» перенесено в архів. Його й далі можна відкрити зі списку «Архів», але додати чи змінити нічого не можна.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Спільний рахунок повернуто з архіву',
      body: `${owner}: рахунок «${account}» повернуто з архіву. Ним знову можна користуватися.`,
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
    archived: ({ owner, account }) => ({
      title: 'Агульны рахунак у архіве',
      body: `${owner}: рахунак «${account}» перанесены ў архіў. Яго па-ранейшаму можна адкрыць са спіса «Архіў», але дадаць ці змяніць нічога нельга.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Агульны рахунак вернуты з архіва',
      body: `${owner}: рахунак «${account}» вернуты з архіва. Ім зноў можна карыстацца.`,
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
    archived: ({ owner, account }) => ({
      title: 'Gedeelde rekening gearchiveerd',
      body: `${owner} heeft de rekening “${account}” gearchiveerd. Je kunt haar nog openen via de lijst Gearchiveerd, maar er kan niets worden toegevoegd of gewijzigd.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Gedeelde rekening uit het archief gehaald',
      body: `${owner} heeft de rekening “${account}” uit het archief gehaald. Je kunt haar weer gebruiken.`,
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
    archived: ({ owner, account }) => ({
      title: 'Conta partilhada arquivada',
      body: `${owner} arquivou a conta «${account}». Pode continuar a abri-la na lista de arquivadas, mas não é possível adicionar nem alterar nada.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Conta partilhada retirada do arquivo',
      body: `${owner} retirou a conta «${account}» do arquivo. Pode voltar a usá-la.`,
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
    archived: ({ owner, account }) => ({
      title: 'Conta compartilhada arquivada',
      body: `${owner} arquivou a conta “${account}”. Você ainda pode abri-la na lista de arquivadas, mas não é possível adicionar nem alterar nada.`,
    }),
    unarchived: ({ owner, account }) => ({
      title: 'Conta compartilhada desarquivada',
      body: `${owner} tirou a conta “${account}” do arquivo. Você pode usá-la novamente.`,
    }),
  },
};

export const ACCOUNT_NOTICE_LANGS = Object.keys(translations);

export function accountNoticeCopy(lang: string | null | undefined) {
  return translations[lang ?? 'en'] ?? translations.en;
}
