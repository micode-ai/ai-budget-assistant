"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blockedDigestPushTitle = blockedDigestPushTitle;
exports.blockedDigestPushBody = blockedDigestPushBody;
const CHANNEL_LABELS = {
    telegram: 'Telegram',
    whatsapp: 'WhatsApp',
    slack: 'Slack',
};
const MESSAGES = {
    en: {
        title: 'Voice digest paused',
        body: (ch) => `We couldn't reach you in ${ch}. Turn it back on in Settings → Chat bots.`,
    },
    pl: {
        title: 'Cotygodniowe podsumowanie głosowe wstrzymane',
        body: (ch) => `Nie udało się dotrzeć do Ciebie przez ${ch}. Włącz je ponownie w Ustawienia → Boty czatu.`,
    },
    de: {
        title: 'Sprachzusammenfassung pausiert',
        body: (ch) => `Wir konnten dich über ${ch} nicht erreichen. Schalte sie in Einstellungen → Chat-Bots wieder ein.`,
    },
    es: {
        title: 'Resumen de voz en pausa',
        body: (ch) => `No pudimos contactarte por ${ch}. Vuelve a activarlo en Ajustes → Bots de chat.`,
    },
    fr: {
        title: 'Résumé vocal en pause',
        body: (ch) => `Nous n'avons pas pu vous joindre sur ${ch}. Réactivez-le dans Paramètres → Bots de chat.`,
    },
    ru: {
        title: 'Голосовой дайджест приостановлен',
        body: (ch) => `Не удалось связаться с вами через ${ch}. Включите его снова в Настройки → Чат-боты.`,
    },
    ua: {
        title: 'Голосовий дайджест призупинено',
        body: (ch) => `Не вдалося зв'язатися з вами через ${ch}. Увімкніть його знову в Налаштування → Чат-боти.`,
    },
    be: {
        title: 'Галасавы дайджэст прыпынены',
        body: (ch) => `Не ўдалося звязацца з вамі праз ${ch}. Уключыце яго зноў у Налады → Чат-боты.`,
    },
    nl: {
        title: 'Spraaksamenvatting gepauzeerd',
        body: (ch) => `We konden je niet bereiken via ${ch}. Zet het weer aan in Instellingen → Chatbots.`,
    },
    pt: {
        title: 'Resumo por voz em pausa',
        body: (ch) => `Não conseguimos enviar-lhe o resumo através do ${ch}. Volte a ativá-lo em Definições → Bots de chat.`,
    },
    br: {
        title: 'Resumo por voz pausado',
        body: (ch) => `Não conseguimos falar com você pelo ${ch}. Ative de novo em Configurações → Bots de chat.`,
    },
};
function messagesFor(lang) {
    return MESSAGES[lang] ?? MESSAGES.en;
}
function blockedDigestPushTitle(lang) {
    return messagesFor(lang).title;
}
function blockedDigestPushBody(lang, channel) {
    return messagesFor(lang).body(CHANNEL_LABELS[channel]);
}
//# sourceMappingURL=voice-digest-blocked-i18n.js.map