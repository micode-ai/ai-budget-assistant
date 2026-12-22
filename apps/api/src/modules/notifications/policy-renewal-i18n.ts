/** Push copy for insurance renewal reminders, all 11 locales; an unknown language falls back to English. */
interface Pack {
  title: (name: string, days: number) => string;
  body: string;
}

const PACKS: Record<string, Pack> = {
  en: {
    title: (n, d) => `${n}: policy renews in ${d} days`,
    body: 'A good moment to compare offers before it renews.',
  },
  ru: {
    title: (n, d) => `${n}: продление полиса через ${d} дн.`,
    body: 'Самое время сравнить предложения до продления.',
  },
  ua: {
    title: (n, d) => `${n}: поновлення поліса через ${d} дн.`,
    body: 'Саме час порівняти пропозиції до поновлення.',
  },
  be: {
    title: (n, d) => `${n}: працяг поліса праз ${d} дн.`,
    body: 'Самы час параўнаць прапановы да працягу.',
  },
  pl: {
    title: (n, d) => `${n}: odnowienie polisy za ${d} dni`,
    body: 'Dobry moment, żeby porównać oferty przed odnowieniem.',
  },
  de: {
    title: (n, d) => `${n}: Police verlängert sich in ${d} Tagen`,
    body: 'Ein guter Zeitpunkt, Angebote vor der Verlängerung zu vergleichen.',
  },
  es: {
    title: (n, d) => `${n}: la póliza se renueva en ${d} días`,
    body: 'Buen momento para comparar ofertas antes de la renovación.',
  },
  fr: {
    title: (n, d) => `${n} : le contrat se renouvelle dans ${d} jours`,
    body: 'Le bon moment pour comparer les offres avant le renouvellement.',
  },
  nl: {
    title: (n, d) => `${n}: polis wordt over ${d} dagen verlengd`,
    body: 'Een goed moment om aanbiedingen te vergelijken vóór de verlenging.',
  },
  pt: {
    title: (n, d) => `${n}: a apólice renova dentro de ${d} dias`,
    body: 'Boa altura para comparar propostas antes da renovação.',
  },
  br: {
    title: (n, d) => `${n}: a apólice renova em ${d} dias`,
    body: 'Bom momento para comparar ofertas antes da renovação.',
  },
};

const pack = (lang: string): Pack => PACKS[lang] ?? PACKS.en;

export const policyRenewalTitle = (lang: string, p: { name: string; days: number }): string =>
  pack(lang).title(p.name, p.days);
export const policyRenewalBody = (lang: string): string => pack(lang).body;
