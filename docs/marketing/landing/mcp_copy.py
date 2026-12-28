# -*- coding: utf-8 -*-
"""Copy of the MCP connector page: /mcp/ (pl) and /en/mcp/ (en), rendered by mcp_page() (ABA-1078).

Truth rules. Every statement here is about access to a person's financial data, so check it against
docs/wiki/features/mcp-connector.md and user_docs/<lang>/45-connected-apps.md before changing it:
- access is read-only BY DEFAULT; writing needs the "Allow changes" switch on the consent page;
- even then: expenses, incomes and shopping-list items only, never budgets, never receipt photos;
- a fully encrypted account cannot be connected; a text-encrypted one stays read-only;
- name an assistant's menu path only for Claude. ChatGPT's availability depends on the plan.
Do not count the tools: the number changes and the list below says what they do.
"""

MCP_URL = "https://api.ai-budget.pl/mcp"

MCP_PAGE = {
 "pl": {
  "title": "Konektor MCP do budżetu domowego: Claude i ChatGPT",
  "meta": "Połącz asystenta AI z domowym budżetem przez MCP. Pytaj o wydatki, pozycje z paragonów i ceny. Domyślnie tylko odczyt, konta wybierasz sam.",
  "h1": "Konektor MCP AI Budget: zapytaj asystenta AI o swoje wydatki",
  "lead": "<strong>AI Budget Assistant ma własny konektor MCP. Asystent AI, który obsługuje takie konektory, na przykład Claude, może dzięki niemu odpowiadać na pytania o Twoje prawdziwe wydatki, także o pojedyncze produkty z paragonów.</strong> Domyślnie tylko czyta. Sam wybierasz, które konta widzi.",
  "h_addr": "Adres konektora",
  "h_ask": "O co możesz zapytać",
  "ask": ["Ile wydaliśmy w tym roku na pieluchy?", "Gdzie masło było najtańsze?", "Która kategoria urosła najbardziej od zeszłego miesiąca?",
          "Czy mieszczę się w budżecie na jedzenie?", "Kto jest mi jeszcze winien pieniądze?", "Co mam na liście zakupów?"],
  "ask_note": "Pytania o produkty działają, gdy paragony są zapisane z pozycjami, na przykład ze zdjęcia. Wydatku, którego nie ma w aplikacji, asystent nie zobaczy.",
  "h_how": "Jak połączyć",
  "how": ["W asystencie dodaj własny konektor. W Claude: <strong>Ustawienia → Konektory → Dodaj własny konektor</strong>. Wklej adres podany wyżej.",
          "Otworzy się strona AI Budget. Zaloguj się, zaznacz konta i dotknij <strong>Zezwól</strong>.",
          "Wróć do rozmowy i zadaj pytanie."],
  "how_note": "Potrzebujesz konta w AI Budget z zapisanymi wydatkami. Własne konektory w ChatGPT i innych asystentach zależą od planu i trybu, więc sprawdź to u dostawcy. Szczegóły opisuje <a href=\"__ARTICLE__\">poradnik krok po kroku</a>.",
  "h_scope": "Co asystent może, a czego nie",
  "th": ["", "Domyślnie", "Po włączeniu „Zezwól na zmiany”"],
  "rows": [
   ["Wydatki i pozycje paragonów", "odczyt", "odczyt, dodawanie, zmiana, usuwanie wydatków"],
   ["Przychody", "odczyt", "odczyt, dodawanie, zmiana, usuwanie"],
   ["Listy zakupów", "odczyt", "odczyt, dodawanie, odhaczanie, usuwanie pozycji"],
   ["Ceny produktów w sklepach, w których kupujesz", "odczyt", "odczyt"],
   ["Budżety, sumy wydatków, kategorie, tagi, projekty", "odczyt", "odczyt"],
   ["Długi i cele oszczędnościowe", "odczyt", "odczyt"],
   ["Zdjęcia paragonów i hasło", "brak dostępu", "brak dostępu"]],
  "h_priv": "Prywatność",
  "priv": ["Przełącznik <strong>Zezwól na zmiany</strong> jest domyślnie wyłączony.",
           "Dane, o które pytasz, trafiają do wybranego asystenta i podlegają jego polityce prywatności.",
           "Na koncie wspólnym asystent widzi wpisy wszystkich osób.",
           "Konta z pełnym szyfrowaniem nie da się połączyć. Konto z szyfrowaniem tekstu działa tylko do odczytu, bez opisów, sklepów i pozycji paragonów.",
           "Dostęp odbierzesz w <strong>Ustawienia → Połączone aplikacje</strong>. Znika od razu. <a href=\"/help/pl/connected-apps/\">Więcej w pomocy</a>."],
  "h_tech": "Dla deweloperów",
  "tech": ["Transport: Streamable HTTP, <code>POST</code> na adres konektora, bez sesji.",
           "Autoryzacja: OAuth 2.0 z PKCE (S256) i dynamiczną rejestracją klienta.",
           "Metadane: <a href=\"https://api.ai-budget.pl/.well-known/oauth-protected-resource\">oauth-protected-resource</a>."],
  "tech_note": "Budujesz zwykłą integrację? Zobacz <a href=\"__DEV__\">publiczne API</a>.",
  "h_faq": "Najczęstsze pytania",
  "faq": [
   ["Czy asystent może zmienić albo usunąć moje wydatki?", "Domyślnie nie, ma tylko odczyt. Może to zrobić dopiero wtedy, gdy na stronie zgody włączysz „Zezwól na zmiany”. Budżetów nie zmieni nigdy."],
   ["Czy konektor jest płatny?", "AI Budget nie pobiera za konektor osobnej opłaty. Dostawca asystenta może wymagać planu, który pozwala dodawać własne konektory."],
   ["Czy aplikacja łączy się z moim bankiem?", "Nie. Asystent widzi to, co jest w AI Budget: wydatki wpisane ręcznie lub głosem, z paragonów, z wyciągów i z powiadomień bankowych na Androidzie."],
   ["Jak odłączyć asystenta?", "Otwórz Ustawienia → Połączone aplikacje i dotknij Rozłącz. Asystent traci dostęp od razu."]],
  "cta": "Otwórz AI Budget", "more": "Strona konektora MCP",
 },
 "en": {
  "title": "MCP Connector for Your Household Budget: Claude, ChatGPT",
  "meta": "Connect an AI assistant to your household budget over MCP. Ask about spending, receipt items and prices. Read-only by default; you pick the accounts.",
  "h1": "AI Budget MCP connector: ask your AI assistant about your spending",
  "lead": "<strong>AI Budget Assistant has its own MCP connector. An AI assistant that supports such connectors, for example Claude, can use it to answer questions about your real spending, down to single products on your receipts.</strong> By default it only reads. You choose which accounts it sees.",
  "h_addr": "Connector address",
  "h_ask": "What you can ask",
  "ask": ["How much did we spend on nappies this year?", "Where was butter cheapest?", "Which category grew the most since last month?",
          "Am I within my food budget?", "Who still owes me money?", "What is on my shopping list?"],
  "ask_note": "Questions about products work when receipts are saved with their items, for example from a photo. The assistant cannot see an expense that is not in the app.",
  "h_how": "How to connect",
  "how": ["Add a custom connector in your assistant. In Claude: <strong>Settings → Connectors → Add custom connector</strong>. Paste the address above.",
          "An AI Budget page opens. Sign in, tick the accounts and tap <strong>Allow</strong>.",
          "Go back to the chat and ask your question."],
  "how_note": "You need an AI Budget account with some expenses in it. Custom connectors in ChatGPT and other assistants depend on the plan and mode, so check with the vendor. The <a href=\"__ARTICLE__\">step-by-step guide</a> has the details.",
  "h_scope": "What the assistant can and cannot do",
  "th": ["", "By default", "With “Allow changes” on"],
  "rows": [
   ["Expenses and receipt items", "read", "read; add, change and delete expenses"],
   ["Income", "read", "read, add, change, delete"],
   ["Shopping lists", "read", "read; add, tick off and remove items"],
   ["Product prices in the shops you use", "read", "read"],
   ["Budgets, spending totals, categories, tags, projects", "read", "read"],
   ["Debts and savings goals", "read", "read"],
   ["Receipt photos and your password", "no access", "no access"]],
  "h_priv": "Privacy",
  "priv": ["The <strong>Allow changes</strong> switch is off by default.",
           "The data you ask about goes to the assistant you chose, under that assistant's privacy policy.",
           "In a shared account the assistant sees everyone's entries.",
           "A fully encrypted account cannot be connected. A text-encrypted account is read-only, without descriptions, shops or receipt items.",
           "Remove access in <strong>Settings → Connected apps</strong>. It ends at once. <a href=\"/help/en/connected-apps/\">More in the help center</a>."],
  "h_tech": "For developers",
  "tech": ["Transport: Streamable HTTP, <code>POST</code> to the connector address, stateless.",
           "Authorization: OAuth 2.0 with PKCE (S256) and dynamic client registration.",
           "Metadata: <a href=\"https://api.ai-budget.pl/.well-known/oauth-protected-resource\">oauth-protected-resource</a>."],
  "tech_note": "Building a regular integration? See the <a href=\"__DEV__\">public API</a>.",
  "h_faq": "Common questions",
  "faq": [
   ["Can the assistant change or delete my expenses?", "Not by default: it has read access only. It can do so only if you turn on “Allow changes” on the consent page. It can never change budgets."],
   ["Does the connector cost anything?", "AI Budget charges no separate fee for the connector. The assistant's vendor may require a plan that allows custom connectors."],
   ["Does the app connect to my bank?", "No. The assistant sees what is in AI Budget: expenses typed or spoken, from receipts, from bank statements, and from bank notifications on Android."],
   ["How do I disconnect the assistant?", "Open Settings → Connected apps and tap Disconnect. The assistant loses access at once."]],
  "cta": "Open AI Budget", "more": "MCP connector page",
 },
}
