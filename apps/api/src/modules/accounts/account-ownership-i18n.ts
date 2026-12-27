/** Copy of the account handover pushes, keyed by `user.language` with an English fallback. */
export type OwnershipEvent = 'offer' | 'transferred' | 'declined';

// `{p}` is the other person (the new owner for `transferred`), `{a}` the account name.
const translations: Record<string, Record<OwnershipEvent, [title: string, body: string]>> = {
  en: {
    offer: ['Account handover', '{p} wants to make you the owner of “{a}”. Open the account to accept or decline.'],
    transferred: ['New account owner', '{p} is now the owner of “{a}”.'],
    declined: ['Handover declined', '{p} declined to take over “{a}”. You are still the owner.'],
  },
  pl: {
    offer: ['Przekazanie konta', '{p} chce przekazać Ci konto „{a}”. Otwórz konto, aby przyjąć lub odrzucić.'],
    transferred: ['Nowy właściciel konta', 'Właścicielem konta „{a}” jest teraz {p}.'],
    declined: ['Przekazanie odrzucone', '{p} nie przejmuje konta „{a}”. Nadal jesteś właścicielem.'],
  },
  de: {
    offer: ['Kontoübergabe', '{p} möchte dir das Konto „{a}“ übertragen. Öffne das Konto, um anzunehmen oder abzulehnen.'],
    transferred: ['Neuer Kontoinhaber', '{p} ist jetzt Inhaber von „{a}“.'],
    declined: ['Übergabe abgelehnt', '{p} hat die Übernahme von „{a}“ abgelehnt. Du bist weiterhin Inhaber.'],
  },
  es: {
    offer: ['Traspaso de cuenta', '{p} quiere hacerte propietario de «{a}». Abre la cuenta para aceptar o rechazar.'],
    transferred: ['Nuevo propietario', '{p} ahora es el propietario de «{a}».'],
    declined: ['Traspaso rechazado', '{p} no ha aceptado «{a}». Sigues siendo el propietario.'],
  },
  fr: {
    offer: ['Transfert de compte', '{p} souhaite vous confier la propriété de « {a} ». Ouvrez le compte pour accepter ou refuser.'],
    transferred: ['Nouveau propriétaire', '{p} est désormais propriétaire de « {a} ».'],
    declined: ['Transfert refusé', '{p} a refusé de reprendre « {a} ». Vous restez propriétaire.'],
  },
  ru: {
    offer: ['Передача аккаунта', '{p} предлагает вам стать владельцем аккаунта «{a}». Откройте аккаунт, чтобы принять или отклонить.'],
    transferred: ['Новый владелец аккаунта', 'Владелец аккаунта «{a}» теперь {p}.'],
    declined: ['Передача отклонена', '{p} не принимает аккаунт «{a}». Владелец по-прежнему вы.'],
  },
  ua: {
    offer: ['Передача акаунта', '{p} пропонує вам стати власником акаунта «{a}». Відкрийте акаунт, щоб прийняти або відхилити.'],
    transferred: ['Новий власник акаунта', 'Власник акаунта «{a}» тепер {p}.'],
    declined: ['Передачу відхилено', '{p} не приймає акаунт «{a}». Власник, як і раніше, ви.'],
  },
  be: {
    offer: ['Перадача акаўнта', '{p} прапануе вам стаць уладальнікам акаўнта «{a}». Адкрыйце акаўнт, каб прыняць або адхіліць.'],
    transferred: ['Новы ўладальнік акаўнта', 'Уладальнік акаўнта «{a}» цяпер {p}.'],
    declined: ['Перадачу адхілена', '{p} не прымае акаўнт «{a}». Уладальнік па-ранейшаму вы.'],
  },
  nl: {
    offer: ['Account overdragen', '{p} wil jou eigenaar maken van “{a}”. Open het account om te accepteren of te weigeren.'],
    transferred: ['Nieuwe eigenaar', '{p} is nu de eigenaar van “{a}”.'],
    declined: ['Overdracht geweigerd', '{p} neemt “{a}” niet over. Jij bent nog steeds de eigenaar.'],
  },
  pt: {
    offer: ['Transferência de conta', '{p} quer torná-lo proprietário de «{a}». Abra a conta para aceitar ou recusar.'],
    transferred: ['Novo proprietário', '{p} é agora o proprietário de «{a}».'],
    declined: ['Transferência recusada', '{p} não aceitou «{a}». Continua a ser o proprietário.'],
  },
  br: {
    offer: ['Transferência de conta', '{p} quer tornar você o proprietário de “{a}”. Abra a conta para aceitar ou recusar.'],
    transferred: ['Novo proprietário', '{p} agora é o proprietário de “{a}”.'],
    declined: ['Transferência recusada', '{p} não aceitou “{a}”. Você continua sendo o proprietário.'],
  },
};

export function ownershipCopy(lang: string, event: OwnershipEvent, p: { person: string; account: string }) {
  const [title, body] = (translations[lang] ?? translations.en)[event];
  // One pass, so a name containing a placeholder is not expanded again.
  return { title, body: body.replace(/\{([pa])\}/g, (_, key: string) => (key === 'p' ? p.person : p.account)) };
}
