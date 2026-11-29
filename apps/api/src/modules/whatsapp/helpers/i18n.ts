import {
  sharedMessages,
  createBotT,
  buildCategorySplitLine as buildSharedCategorySplitLine,
  buildItemListBlock as buildSharedItemListBlock,
  buildShoppingListReconciliationLine as buildSharedShoppingListReconciliationLine,
  type CategorySplitLineItem,
} from '../../../common/bot-i18n/shared-messages';
import type { EditableItem } from '../../../common/utils/receipt-item-edit';

/**
 * WhatsApp-only copy — everything else lives in the shared dictionary
 * (see common/bot-i18n/shared-messages.ts). linkFirst/welcomeNew/
 * unlinkSuccess/helpText mention the WhatsApp-specific setup flow (settings
 * location, "number" vs. "workspace") beyond what a `{{platform}}` swap can
 * express, so they stay as full overrides here.
 */
const platformMessages: Record<string, Record<string, string>> = {
  linkFirst: {
    en: 'Please link your account first. Send `link YOUR_CODE` — get the code in the app (Settings → WhatsApp Bot).',
    ru: 'Сначала привяжите аккаунт. Отправьте `link ВАШ_КОД` — код получите в приложении (Настройки → WhatsApp Бот).',
    ua: 'Спочатку прив\'яжіть акаунт. Надішліть `link ВАШ_КОД` — код отримайте в додатку (Налаштування → WhatsApp Бот).',
    de: 'Bitte verknüpfen Sie zuerst Ihr Konto. Senden Sie `link IHR_CODE` — Code in der App (Einstellungen → WhatsApp Bot).',
    es: 'Primero vincula tu cuenta. Envía `link TU_CÓDIGO` — obtén el código en la app (Configuración → WhatsApp Bot).',
    fr: 'Veuillez d\'abord lier votre compte. Envoyez `link VOTRE_CODE` — obtenez le code dans l\'app (Paramètres → Bot WhatsApp).',
    pl: 'Najpierw połącz swoje konto. Wyślij `link TWÓJ_KOD` — kod znajdziesz w aplikacji (Ustawienia → WhatsApp Bot).',
    be: 'Спачатку прывяжыце акаўнт. Адпраўце `link ВАШ_КОД` — код атрымайце ў праграме (Налады → WhatsApp Бот).',
    nl: 'Koppel je account eerst. Stuur `link JOUW_CODE` — haal de code op in de app (Instellingen → WhatsApp Bot).',
    pt: 'Associe primeiro a sua conta. Envie `link O_SEU_CÓDIGO` — obtenha o código na aplicação (Definições → Bot do WhatsApp).',
    br: 'Vincule sua conta primeiro. Envie `link SEU_CÓDIGO` — pegue o código no app (Configurações → Bot do WhatsApp).',
  },
  welcomeNew: {
    en: '👋 Welcome to Budget Assistant!\n\nTo connect this WhatsApp number to your account, open the app:\n1. Settings → WhatsApp Bot\n2. Tap "Connect WhatsApp"\n3. Send the code here: `link YOUR_CODE`\n\nExample: `link A3K9F2`',
    ru: '👋 Добро пожаловать в Budget Assistant!\n\nДля привязки этого WhatsApp к аккаунту откройте приложение:\n1. Настройки → WhatsApp Бот\n2. Нажмите «Подключить WhatsApp»\n3. Отправьте код сюда: `link ВАШ_КОД`\n\nПример: `link A3K9F2`',
    ua: '👋 Ласкаво просимо до Budget Assistant!\n\nДля прив\'язки цього WhatsApp до акаунту відкрийте додаток:\n1. Налаштування → WhatsApp Бот\n2. Натисніть «Підключити WhatsApp»\n3. Надішліть код сюди: `link ВАШ_КОД`\n\nПриклад: `link A3K9F2`',
    de: '👋 Willkommen beim Budget Assistant!\n\nUm diese WhatsApp-Nummer mit Ihrem Konto zu verbinden, öffnen Sie die App:\n1. Einstellungen → WhatsApp Bot\n2. „WhatsApp verbinden" antippen\n3. Code hier senden: `link IHR_CODE`\n\nBeispiel: `link A3K9F2`',
    es: '👋 ¡Bienvenido a Budget Assistant!\n\nPara vincular este WhatsApp a tu cuenta, abre la app:\n1. Configuración → WhatsApp Bot\n2. Toca "Conectar WhatsApp"\n3. Envía el código aquí: `link TU_CÓDIGO`\n\nEjemplo: `link A3K9F2`',
    fr: '👋 Bienvenue sur Budget Assistant !\n\nPour lier ce WhatsApp à votre compte, ouvrez l\'app :\n1. Paramètres → Bot WhatsApp\n2. Appuyez sur « Connecter WhatsApp »\n3. Envoyez le code ici : `link VOTRE_CODE`\n\nExemple : `link A3K9F2`',
    pl: '👋 Witaj w Budget Assistant!\n\nAby połączyć ten WhatsApp z kontem, otwórz aplikację:\n1. Ustawienia → WhatsApp Bot\n2. Dotknij „Połącz WhatsApp"\n3. Wyślij kod tutaj: `link TWÓJ_KOD`\n\nPrzykład: `link A3K9F2`',
    be: '👋 Сардэчна запрашаем у Budget Assistant!\n\nКаб прывязаць гэты WhatsApp да акаўнта, адкрыйце праграму:\n1. Налады → WhatsApp Бот\n2. Націсніце «Падключыць WhatsApp»\n3. Адпраўце код сюды: `link ВАШ_КОД`\n\nПрыклад: `link A3K9F2`',
    nl: '👋 Welkom bij Budget Assistant!\n\nOm dit WhatsApp-nummer aan je account te koppelen, open de app:\n1. Instellingen → WhatsApp Bot\n2. Tik op "WhatsApp koppelen"\n3. Stuur de code hier: `link JOUW_CODE`\n\nVoorbeeld: `link A3K9F2`',
    pt: '👋 Bem-vindo ao Budget Assistant!\n\nPara ligar este número de WhatsApp à sua conta, abra a aplicação:\n1. Definições → Bot do WhatsApp\n2. Toque em «Ligar o WhatsApp»\n3. Envie o código aqui: `link O_SEU_CÓDIGO`\n\nExemplo: `link A3K9F2`',
    br: '👋 Bem-vindo ao Budget Assistant!\n\nPara conectar este número de WhatsApp à sua conta, abra o app:\n1. Configurações → Bot do WhatsApp\n2. Toque em “Conectar o WhatsApp”\n3. Envie o código aqui: `link SEU_CÓDIGO`\n\nExemplo: `link A3K9F2`',
  },
  unlinkSuccess: {
    en: '✅ Your WhatsApp has been unlinked. Send `link YOUR_CODE` to connect again.',
    ru: '✅ WhatsApp отвязан. Отправьте `link ВАШ_КОД` для повторного подключения.',
    ua: '✅ WhatsApp від\'язано. Надішліть `link ВАШ_КОД` для повторного підключення.',
    de: '✅ WhatsApp wurde getrennt. Senden Sie `link IHR_CODE` zum erneuten Verbinden.',
    es: '✅ WhatsApp desvinculado. Envía `link TU_CÓDIGO` para reconectar.',
    fr: '✅ WhatsApp dissocié. Envoyez `link VOTRE_CODE` pour reconnecter.',
    pl: '✅ WhatsApp odłączony. Wyślij `link TWÓJ_KOD`, aby połączyć ponownie.',
    be: '✅ WhatsApp адвязаны. Адпраўце `link ВАШ_КОД` для паўторнага падключэння.',
    nl: '✅ Je WhatsApp is losgekoppeld. Stuur `link JOUW_CODE` om opnieuw te verbinden.',
    pt: '✅ O seu WhatsApp foi desassociado. Envie `link O_SEU_CÓDIGO` para voltar a ligá-lo.',
    br: '✅ Seu WhatsApp foi desvinculado. Envie `link SEU_CÓDIGO` para conectar de novo.',
  },
  helpText: {
    en: '*Available commands:*\n\nexpense <amount> [description] — Add an expense\nincome <amount> [description] — Add income\ngroup <amount> [currency] [description] — Add to a shared group\ncategory [type] <name> — Create a category\ncategories — List & delete categories\ncategorize — Sort uncategorized expenses\nusage — View AI usage and limits\ndigest on|off|now — Weekly voice digest\n📊 stats — Spending charts\naccount — Switch between accounts\nnewchat — Start a new AI conversation\nunlink — Disconnect WhatsApp\nhelp — Show this message\n\n*Other features:*\n🎤 Send a *voice message* to add expenses or chat with AI\n📷 Send a *receipt photo* to scan and create an expense\n💬 Just type any message to *chat with the AI assistant*',
    ru: '*Доступные команды:*\n\nexpense <сумма> [описание] — Добавить расход\nincome <сумма> [описание] — Добавить доход\ngroup <сумма> [валюта] [описание] — Добавить в общую группу\ncategory [тип] <название> — Создать категорию\ncategories — Список и удаление категорий\ncategorize — Разобрать расходы без категории\nusage — Использование AI и лимиты\ndigest on|off|now — Еженедельный голосовой дайджест\n📊 stats — Графики расходов\naccount — Переключить аккаунт\nnewchat — Начать новый разговор с ИИ\nunlink — Отвязать WhatsApp\nhelp — Показать это сообщение\n\n*Другие возможности:*\n🎤 Отправьте *голосовое сообщение* для добавления расходов или чата с ИИ\n📷 Отправьте *фото чека* для сканирования\n💬 Просто напишите сообщение для *чата с ИИ-ассистентом*',
    ua: '*Доступні команди:*\n\nexpense <сума> [опис] — Додати витрату\nincome <сума> [опис] — Додати дохід\ngroup <сума> [валюта] [опис] — Додати до спільної групи\ncategory [тип] <назва> — Створити категорію\ncategories — Список та видалення категорій\ncategorize — Розібрати витрати без категорії\nusage — Використання AI та ліміти\ndigest on|off|now — Щотижневий голосовий дайджест\n📊 stats — Графіки витрат\naccount — Переключити акаунт\nnewchat — Почати нову розмову з ШІ\nunlink — Від\'язати WhatsApp\nhelp — Показати це повідомлення\n\n*Інші можливості:*\n🎤 Надішліть *голосове повідомлення*\n📷 Надішліть *фото чеку* для сканування\n💬 Просто напишіть повідомлення для *чату з ШІ*',
    de: '*Verfügbare Befehle:*\n\nexpense <Betrag> [Beschreibung] — Ausgabe hinzufügen\nincome <Betrag> [Beschreibung] — Einnahme hinzufügen\ngroup <Betrag> [Währung] [Beschreibung] — Zu einer gemeinsamen Gruppe hinzufügen\ncategory [Typ] <Name> — Kategorie erstellen\ncategories — Kategorien auflisten\ncategorize — Unkategorisierte Ausgaben sortieren\nusage — AI-Nutzung und Limits\ndigest on|off|now — Wöchentlicher Sprach-Digest\n📊 stats — Ausgabendiagramme\naccount — Konto wechseln\nnewchat — Neues KI-Gespräch\nunlink — WhatsApp trennen\nhelp — Diese Nachricht anzeigen\n\n*Weitere Funktionen:*\n🎤 *Sprachnachricht* senden\n📷 *Belegfoto* senden\n💬 Einfach schreiben für *KI-Chat*',
    es: '*Comandos disponibles:*\n\nexpense <monto> [descripción] — Agregar gasto\nincome <monto> [descripción] — Agregar ingreso\ngroup <monto> [moneda] [descripción] — Añadir a un grupo compartido\ncategory [tipo] <nombre> — Crear categoría\ncategories — Listar categorías\ncategorize — Clasificar gastos sin categoría\nusage — Uso de AI y límites\ndigest on|off|now — Resumen de voz semanal\n📊 stats — Gráficos de gastos\naccount — Cambiar cuenta\nnewchat — Nueva conversación AI\nunlink — Desvincular WhatsApp\nhelp — Mostrar este mensaje\n\n*Otras funciones:*\n🎤 Envía un *mensaje de voz*\n📷 Envía una *foto de recibo*\n💬 Escribe para *chatear con IA*',
    fr: '*Commandes disponibles :*\n\nexpense <montant> [description] — Ajouter une dépense\nincome <montant> [description] — Ajouter un revenu\ngroup <montant> [devise] [description] — Ajouter à un groupe partagé\ncategory [type] <nom> — Créer une catégorie\ncategories — Lister les catégories\ncategorize — Trier les dépenses sans catégorie\nusage — Utilisation AI et limites\ndigest on|off|now — Résumé vocal hebdomadaire\n📊 stats — Graphiques de dépenses\naccount — Changer de compte\nnewchat — Nouvelle conversation IA\nunlink — Dissocier WhatsApp\nhelp — Afficher ce message\n\n*Autres fonctions :*\n🎤 Envoyez un *message vocal*\n📷 Envoyez une *photo de reçu*\n💬 Écrivez pour *discuter avec l\'IA*',
    pl: '*Dostępne polecenia:*\n\nexpense <kwota> [opis] — Dodaj wydatek\nincome <kwota> [opis] — Dodaj dochód\ngroup <kwota> [waluta] [opis] — Dodaj do wspólnej grupy\ncategory [typ] <nazwa> — Utwórz kategorię\ncategories — Lista kategorii\ncategorize — Uporządkuj wydatki bez kategorii\nusage — Użycie AI i limity\ndigest on|off|now — Cotygodniowe podsumowanie głosowe\n📊 stats — Wykresy wydatków\naccount — Zmień konto\nnewchat — Nowa rozmowa z AI\nunlink — Odłącz WhatsApp\nhelp — Pokaż to polecenie\n\n*Inne funkcje:*\n🎤 Wyślij *wiadomość głosową*\n📷 Wyślij *zdjęcie paragonu*\n💬 Napisz, aby *porozmawiać z AI*',
    be: '*Даступныя каманды:*\n\nexpense <сума> [апісанне] — Дадаць выдатак\nincome <сума> [апісанне] — Дадаць даход\ngroup <сума> [валюта] [апісанне] — Дадаць у агульную групу\ncategory [тып] <назва> — Стварыць катэгорыю\ncategories — Спіс катэгорый\ncategorize — Разабраць выдаткі без катэгорыі\nusage — Выкарыстанне AI і ліміты\ndigest on|off|now — Штотыднёвы галасавы дайджэст\n📊 stats — Графікі выдаткаў\naccount — Пераключыць акаўнт\nnewchat — Новая размова з ІІ\nunlink — Адвязаць WhatsApp\nhelp — Паказаць гэта паведамленне\n\n*Іншыя магчымасці:*\n🎤 Адпраўце *галасавое паведамленне*\n📷 Адпраўце *фота чэка*\n💬 Проста напішыце для *чата з ІІ*',
    nl: '*Beschikbare opdrachten:*\n\nexpense <bedrag> [omschrijving] — Uitgave toevoegen\nincome <bedrag> [omschrijving] — Inkomsten toevoegen\ngroup <bedrag> [valuta] [omschrijving] — Aan een gedeelde groep toevoegen\ncategory [type] <naam> — Categorie aanmaken\ncategories — Categorieën weergeven & verwijderen\ncategorize — Ongecategoriseerde uitgaven sorteren\nusage — AI-gebruik en limieten bekijken\ndigest on|off|now — Wekelijkse spraaksamenvatting\n📊 stats — Uitgavengrafieken\naccount — Tussen accounts wisselen\nnewchat — Nieuw AI-gesprek starten\nunlink — WhatsApp ontkoppelen\nhelp — Dit bericht tonen\n\n*Andere functies:*\n🎤 Stuur een *spraakbericht* om uitgaven toe te voegen of te chatten met AI\n📷 Stuur een *foto van een bon* om te scannen en een uitgave aan te maken\n💬 Typ gewoon een bericht om *met de AI-assistent te chatten*',
    pt: '*Comandos disponíveis:*\n\nexpense <valor> [descrição] — Adicionar uma despesa\nincome <valor> [descrição] — Adicionar uma receita\ngroup <valor> [moeda] [descrição] — Adicionar a um grupo partilhado\ncategory [tipo] <nome> — Criar uma categoria\ncategories — Listar e eliminar categorias\ncategorize — Organizar despesas sem categoria\nusage — Ver a utilização e os limites de IA\ndigest on|off|now — Resumo semanal por voz\n📊 stats — Gráficos de despesas\naccount — Mudar de conta\nnewchat — Iniciar uma nova conversa com a IA\nunlink — Desligar o WhatsApp\nhelp — Mostrar esta mensagem\n\n*Outras funcionalidades:*\n🎤 Envie uma *mensagem de voz* para adicionar despesas ou conversar com a IA\n📷 Envie uma *fotografia do talão* para o ler e criar uma despesa\n💬 Escreva qualquer mensagem para *conversar com o assistente de IA*',
    br: '*Comandos disponíveis:*\n\nexpense <valor> [descrição] — Adicionar uma despesa\nincome <valor> [descrição] — Adicionar uma receita\ngroup <valor> [moeda] [descrição] — Adicionar a um grupo compartilhado\ncategory [tipo] <nome> — Criar uma categoria\ncategories — Listar e excluir categorias\ncategorize — Organizar despesas sem categoria\nusage — Ver o uso e os limites de IA\ndigest on|off|now — Resumo semanal por voz\n📊 stats — Gráficos de despesas\naccount — Trocar de conta\nnewchat — Iniciar uma nova conversa com a IA\nunlink — Desconectar o WhatsApp\nhelp — Mostrar esta mensagem\n\n*Outros recursos:*\n🎤 Envie uma *mensagem de voz* para adicionar despesas ou conversar com a IA\n📷 Envie uma *foto do recibo* para escaneá-lo e criar uma despesa\n💬 Digite qualquer mensagem para *conversar com o assistente de IA*',
  },
};

const messages: Record<string, Record<string, string>> = { ...sharedMessages, ...platformMessages };

export const t = createBotT(messages, { markup: 'markdown', defaultParams: { accountCmd: 'account', platform: 'WhatsApp' } });

export type { CategorySplitLineItem };

export function buildCategorySplitLine(
  splits: CategorySplitLineItem[],
  currencyCode: string,
  lang?: string,
): string {
  return buildSharedCategorySplitLine(t, splits, currencyCode, lang);
}

export function buildItemListBlock(
  items: EditableItem[],
  currencyCode: string,
  total: number,
  lang?: string,
): string {
  return buildSharedItemListBlock(t, items, currencyCode, total, lang);
}

export function buildShoppingListReconciliationLine(checkedLabels: string[], lang?: string): string {
  return buildSharedShoppingListReconciliationLine(t, checkedLabels, lang);
}
