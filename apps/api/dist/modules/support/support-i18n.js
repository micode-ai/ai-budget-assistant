"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.supportReplyTitle = supportReplyTitle;
const REPLY_TITLES = {
    en: 'Reply from the developer',
    de: 'Antwort vom Entwickler',
    es: 'Respuesta del desarrollador',
    fr: 'Réponse du développeur',
    pl: 'Odpowiedź od dewelopera',
    ru: 'Ответ от разработчика',
    ua: 'Відповідь від розробника',
    be: 'Адказ ад распрацоўшчыка',
    nl: 'Antwoord van de ontwikkelaar',
    pt: 'Resposta do programador',
    br: 'Resposta do desenvolvedor',
};
function supportReplyTitle(lang) {
    return REPLY_TITLES[lang] ?? REPLY_TITLES.en;
}
//# sourceMappingURL=support-i18n.js.map