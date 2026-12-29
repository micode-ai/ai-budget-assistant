/**
 * Which household service a bill is for, from its supplier or description. Deterministic: no model, so the figure
 * is the same on every read. A user's own choice (`BillServiceRule`) always wins over this.
 */

/** Lower case, no diacritics, single spaces: "Opłata za prąd" → "oplata za prad". */
export function normalizeBillText(text: string | null | undefined): string {
  return (text ?? '')
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

interface Words {
  service: string;
  /** Suppliers and phrases that mean this service wherever the expense is filed. */
  strict: string[];
  /** Outside the bills category these count only as the whole name: "Gaz", not "gaz pieprzowy". */
  whole: string[];
  /** Too common elsewhere ("woda", "telefon", "gas"): used inside the bills category only. */
  bills: string[];
}

/** First match wins, so gas goes before electricity ("GAZ ENERGIA"). A trailing `*` matches a word's beginning. */
const WORDS: Words[] = [
  {
    service: 'gas',
    strict: ['pgnig', 'gaz energia', 'gaz system', 'нафтогаз', 'газпром межрегионгаз', 'мингаз', 'gas natural', 'gaz de france'],
    whole: ['gaz', 'za gaz', 'oplata za gaz', 'rachunek za gaz', 'газ', 'за газ', 'erdgas'],
    bills: ['gaz', 'gazu', 'gazow*', 'газ', 'газу', 'газа', 'газоснабж*', 'газопостач*', 'gas', 'gasrechnung', 'gasnetz*'],
  },
  {
    service: 'heating',
    strict: ['fernwarme', 'теплосет*', 'тепломереж*', 'stadsverwarming'],
    whole: ['ogrzewanie', 'отопление', 'опалення', 'ацяпленне', 'heizung', 'heating', 'calefaccion', 'chauffage', 'verwarming'],
    bills: ['ogrzewan*', 'cieplo', 'cieplown*', 'отоплен*', 'опален*', 'ацяплен*', 'теплоснабж*', 'heizung*', 'heizkosten', 'heating', 'calefaccion', 'chauffage', 'verwarming', 'aquecimento'],
  },
  {
    service: 'water',
    strict: ['wodociag*', 'водоканал*', 'aquanet', 'wasserwerk*', 'canal de isabel'],
    whole: ['oplata za wode', 'rachunek za wode', 'за воду'],
    bills: ['woda', 'wode', 'wody', 'kanalizac*', 'вода', 'воду', 'воды', 'водоснабж*', 'водопостач*', 'водаадвяд*', 'wasser', 'abwasser', 'water', 'agua', 'eau', 'aguas'],
  },
  {
    service: 'waste',
    strict: ['wywoz smieci', 'вывоз мусора', 'вивезення сміття', 'вываз смецця', 'mullabfuhr', 'abfallwirtschaft'],
    whole: ['smieci', 'za smieci', 'мусор', 'сміття', 'смецце'],
    bills: ['smieci', 'odpad*', 'мусор*', 'сміт*', 'смецц*', 'тко', 'mull', 'abfall*', 'basura*', 'ordures', 'afval*', 'lixo', 'waste', 'garbage', 'trash'],
  },
  {
    service: 'electricity',
    strict: [
      'energa', 'tauron', 'enea', 'pge', 'pge obrot', 'innogy', 'e on', 'vattenfall', 'iberdrola', 'endesa', 'edf', 'enedis', 'eneco', 'edp',
      'enel', 'cemig', 'dtek', 'дтек', 'мосэнергосбыт', 'энергосбыт*', 'минскэнерго', 'yasno', 'energii elektrycznej',
    ],
    whole: ['prad', 'za prad', 'oplata za prad', 'rachunek za prad', 'электричество', 'за свет', 'електроенергія', 'электраэнергія', 'strom', 'electricity', 'electricidad', 'electricite', 'elektriciteit', 'eletricidade'],
    bills: ['prad', 'pradu', 'energi*', 'elektr*', 'электр*', 'електр*', 'светло', 'свет', 'світло', 'святло', 'strom*', 'electric*', 'electricid*', 'luz', 'stroom', 'eletric*', 'energia', 'энерг*'],
  },
  {
    service: 'internet',
    strict: ['upc', 'netia', 'inea', 'ростелеком', 'rostelecom', 'укртелеком', 'белтелеком', 'starlink', 'ziggo', 'movistar fusion'],
    whole: ['internet', 'интернет', 'інтернет', 'інтэрнэт'],
    bills: ['vectra', 'internet*', 'интернет*', 'інтернет*', 'інтэрнэт*', 'swiatlowod*', 'broadband', 'wifi', 'wi fi', 'glasfaser', 'fibra', 'fibre'],
  },
  {
    service: 'phone',
    strict: [
      'orange polska', 'purchase at orange', 't mobile', 'play mobile', 'p4 sp', 'polkomtel', 'plus gsm', 'nju mobile', 'virgin mobile', 'heyah',
      'vodafone', 'kyivstar', 'київстар', 'киевстар', 'lifecell', 'билайн', 'мегафон', 'мтс', 'movistar', 'telekom deutschland', 'telefonica',
    ],
    whole: ['orange', 'doladowanie telefonu', 'mobile number', 'phone bill', 'расходы на телефон', 'мобильная связь'],
    bills: ['orange', 'play', 'plus', 'telefon*', 'komork*', 'abonament', 'phone', 'mobile', 'телефон*', 'мобильн*', 'мобільн*', 'мабільн*', 'связь', 'telefoon*', 'telephone', 'telemovel', 'celular', 'movil', 'handy*', 'mobilfunk'],
  },
  {
    service: 'rent',
    strict: ['czynsz*', 'oplata za lokal', 'wspolnota mieszkaniow*', 'spoldzielnia mieszkaniow*', 'квартплат*', 'hausgeld', 'comunidad de propietarios', 'condominio'],
    whole: ['mieszkanie', 'wynajem mieszkania', 'квартира', 'аренда', 'аренда квартиры', 'оренда', 'оренда квартири', 'арэнда', 'miete', 'kaltmiete', 'warmmiete', 'rent', 'alquiler', 'loyer', 'huur', 'renda', 'aluguel'],
    bills: ['mieszkan*', 'najem', 'lokal', 'аренд*', 'оренд*', 'арэнд*', 'жкх', 'жкг', 'miete', 'rent', 'alquiler', 'loyer', 'huur', 'renda', 'aluguel'],
  },
  {
    service: 'insurance',
    strict: [],
    whole: [],
    bills: ['ubezpiecz*', 'polisa', 'pzu', 'страхов*', 'страхув*', 'страхав*', 'versicherung*', 'insurance', 'seguro*', 'assurance*', 'verzekering*'],
  },
];

const compile = (list: string[]) =>
  list.map((w) => {
    const prefix = w.endsWith('*');
    return ` ${normalizeBillText(w)}${prefix ? '' : ' '}`;
  });

const RULES = WORDS.map((w) => ({
  service: w.service,
  strict: compile(w.strict),
  whole: new Set(w.whole.map(normalizeBillText)),
  bills: compile(w.bills),
}));

/** The service, or null when the text names none. `inBills`: the expense is in the bills category. */
export function detectService(merchant: string | null | undefined, description: string | null | undefined, inBills: boolean): string | null {
  // The description first: one supplier can bill for several things ("Prąd i gaz" vs "Faktura za gaz").
  const texts = [description, merchant].map(normalizeBillText).filter(Boolean);
  for (const text of texts) {
    const padded = ` ${text} `;
    const hit =
      RULES.find((r) => r.strict.some((w) => padded.includes(w)) || r.whole.has(text)) ??
      (inBills ? RULES.find((r) => r.bills.some((w) => padded.includes(w))) : undefined);
    if (hit) return hit.service;
  }
  return null;
}
