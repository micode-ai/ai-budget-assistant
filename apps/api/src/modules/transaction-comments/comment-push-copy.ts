const TITLES: Record<string, (name: string) => string> = {
  en: (n) => `💬 ${n} commented on your transaction`,
  pl: (n) => `💬 ${n} skomentował(a) Twoją transakcję`,
  de: (n) => `💬 ${n} hat deine Transaktion kommentiert`,
  ru: (n) => `💬 ${n} прокомментировал(а) вашу транзакцию`,
  ua: (n) => `💬 ${n} прокоментував(ла) вашу транзакцію`,
  fr: (n) => `💬 ${n} a commenté votre transaction`,
  es: (n) => `💬 ${n} comentó tu transacción`,
  be: (n) => `💬 ${n} пракаментаваў(ла) вашу транзакцыю`,
  nl: (n) => `💬 ${n} reageerde op je transactie`,
  pt: (n) => `💬 ${n} comentou a sua transação`,
  br: (n) => `💬 ${n} comentou na sua transação`,
};

export function commentPushCopy(lang: string): { title: (name: string) => string } {
  return { title: TITLES[lang] ?? TITLES.en };
}
