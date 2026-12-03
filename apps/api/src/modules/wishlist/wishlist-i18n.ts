/** Push copy for the cooling-off reminder. Unknown languages fall back to English. */
type Copy = { title: string; body: (name: string, price: string) => string };

const COPY: Record<string, Copy> = {
  en: { title: 'Still want it?', body: (n, p) => `Still want the ${n} (${p})? Your wait is over.` },
  pl: { title: 'Nadal chcesz?', body: (n, p) => `Nadal chcesz: ${n} (${p})? Czas oczekiwania minął.` },
  ru: { title: 'Всё ещё хочется?', body: (n, p) => `Всё ещё хотите: ${n} (${p})? Время ожидания вышло.` },
  ua: { title: 'Все ще хочеться?', body: (n, p) => `Все ще хочете: ${n} (${p})? Час очікування минув.` },
  be: { title: 'Усё яшчэ хочацца?', body: (n, p) => `Усё яшчэ хочаце: ${n} (${p})? Час чакання скончыўся.` },
  de: { title: 'Noch Lust darauf?', body: (n, p) => `Willst du ${n} (${p}) noch? Die Wartezeit ist vorbei.` },
  es: { title: '¿Aún lo quieres?', body: (n, p) => `¿Aún quieres ${n} (${p})? Tu espera terminó.` },
  fr: { title: 'Toujours envie ?', body: (n, p) => `Toujours envie de ${n} (${p}) ? Votre attente est terminée.` },
  nl: { title: 'Nog steeds zin?', body: (n, p) => `Wil je ${n} (${p}) nog steeds? Je wachttijd is voorbij.` },
  pt: { title: 'Ainda quer?', body: (n, p) => `Ainda quer ${n} (${p})? O seu tempo de espera acabou.` },
  br: { title: 'Ainda quer?', body: (n, p) => `Ainda quer ${n} (${p})? Seu tempo de espera acabou.` },
};

export function wishlistTitle(lang: string): string {
  return (COPY[lang] ?? COPY.en).title;
}

export function wishlistBody(lang: string, name: string, price: string): string {
  return (COPY[lang] ?? COPY.en).body(name, price);
}
