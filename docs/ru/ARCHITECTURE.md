# Архитектура

Последнее обновление: 2026-09-27

## Обзор системы

AI Budget Assistant построен на монорепозитории с двумя основными приложениями и общими пакетами.

```
┌─────────────────────────────────────────────────────────────────┐
│                       Клиентский слой                            │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                  Expo мобильное приложение                 │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │  │
│  │  │   Экраны    │  │  Хранилища  │  │  Локальная БД   │   │  │
│  │  │(Expo Router)│  │  (Zustand)  │  │ (SQLite/Drizzle)│   │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘   │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTPS / REST API
                              │ Заголовок X-Account-Id
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        Серверный слой                            │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                      NestJS бэкенд                         │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐   │  │
│  │  │ Контроллеры │  │   Сервисы   │  │      Гарды      │   │  │
│  │  │   (REST)    │  │  (Бизнес)   │  │ (JWT + Аккаунт) │   │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘   │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────┬───────┼───────┬──────────────┐
        ▼             ▼       ▼       ▼              ▼
┌────────────┐ ┌──────────┐ ┌──────┐ ┌───────────┐ ┌──────────┐
│ PostgreSQL │ │  Redis   │ │OpenAI│ │ Expo Push │ │ Telegram │
│  (Prisma)  │ │  (Кэш)   │ │ API  │ │    API    │ │   Бот    │
└────────────┘ └──────────┘ └──────┘ └───────────┘ └──────────┘
```

### Поверхности

- **Мобильное приложение** (`apps/mobile`) — iOS и Android, offline-first на SQLite.
- **Веб-приложение** — **тот же** код Expo, собранный для браузера и доступный на `app.ai-budget.pl`, с десктопной раскладкой от 1024 px (см. «Десктопный веб-слой» ниже). Деплоится при каждом push в `development` через `web-deploy.yml`.
- **Админ-панель** (`apps/admin`) — Next.js 16 на `admin.ai-budget.pl`, работает с тем же API (маршруты `/admin/*`, namespace Socket.io `/admin`).
- **Чат-боты** — Telegram, WhatsApp и Slack, все внутри процесса API и на тех же сервисах чата, OCR, Whisper и расходов.
- **Публичные страницы** — гостевые ссылки разделения чека (`/s/...`) и списка покупок (`/sl/...`), HTML с серверной отрисовкой без аутентификации; а также статический маркетинговый сайт и справочный центр (`docs/marketing/`, `docs/wiki/features/marketing-site.md`).

## База знаний (`docs/wiki/`)

Знания уровня функций живут в wiki, которую ведёт LLM, а не в этом файле: [`docs/wiki/index.md`](../wiki/index.md) ссылается на хаб для каждого домена (api, mobile-app, admin-dashboard, auth, offline-sync, ai-features, analytics-insights, subscriptions, три бота, общие пакеты) и на страницу для каждой функции. У каждой страницы одна форма — *What this is · Entry points · Key concepts · Invariants · Known gaps · History*, — а раздел **Invariants** говорит, что нельзя ломать и почему. Этот документ держит картину системы целиком и ссылается на эти страницы, не повторяя их.

Актуальность поддерживают три ритуала:

- **Ingest** — скилл `finish-aba-task`: в конце каждой задачи новое знание попадает на страницу wiki и одной строкой в [`docs/wiki/log.md`](../wiki/log.md); `CLAUDE.md` меняется, только если изменилось правило для всего репозитория.
- **Query** — скилл `wiki-query`: сначала читать wiki, потом код, ссылаться на страницу и записывать дорогую находку обратно, даже если код не менялся.
- **Lint** — `python scripts/wiki-lint.py` (ссылки, упомянутые пути, страницы-сироты) и `scripts/wiki-staleness.py` (страницы, от которых код ушёл вперёд) раз в неделю запускаются в `.github/workflows/wiki-audit.yml` и комментируют задачу *Wiki audit*; модель они не вызывают. Читающая половина — скилл `wiki-audit`, запускаемый в сессии.

Дизайн: `docs/superpowers/specs/2026-09-22-llm-wiki-design.md`.

## Мультиаккаунтная система

Приложение поддерживает мультиаккаунтный доступ с ролевой моделью:

- **Типы аккаунтов**: `personal` (личный), `business` (бизнес), `shared` (общий), `investment` (инвестиции), `trip` (поездка — временный общий кошелёк с разделением расходов и расчётом, `docs/wiki/features/trip-wallet.md`)
- **Роли**: `owner` (полный доступ), `editor` (создание/редактирование), `viewer` (только чтение)
- **Контекст аккаунта**: Все запросы данных включают заголовок `X-Account-Id`; `AccountContextGuard` проверяет членство и роль
- **Приглашения**: Пользователей можно приглашать в аккаунты по инвайт-кодам с истечением срока действия или найти по имени/e-mail и пригласить push-уведомлением (`docs/wiki/features/invite-by-search.md`)

### Ролевая модель доступа

Право на запись проверяется на нескольких слоях, чтобы `viewer` никогда не мог изменить данные аккаунта:

- **`AccountContextGuard`** определяет членство по заголовку `X-Account-Id` и устанавливает `req.accountId` + `req.accountRole`
- **`AccountRoleGuard` + `@RequireRole('owner'|'editor')`** — гард на основе DI (требует `AccountsModule`) для эндпоинтов, требующих конкретной роли
- **`ViewerBlockGuard`** — гард без зависимостей (без импорта `AccountsModule`), применяется как `@UseGuards(new ViewerBlockGuard())` на любом POST/PATCH/PUT/DELETE, изменяющем данные аккаунта; читает `req.accountRole`
- **AI-чат и боты**: write-действия для viewer блокируются в `chat.service.ts` до постановки действия в очередь; состояние пользователя Telegram/WhatsApp несёт `accountRole`, и обработчики записи проверяют его перед выполнением
- **Гейтинг в мобильном UI**: `useAccountStore(s => s.canEdit())` возвращает `false` для viewer; экраны справочных данных и действий записи скрывают кнопки `+`/карандаш/корзина и отключают отклик нажатия на строку (только UI — API всё равно блокирует на сервере)

## Мобильное приложение

### Технологический стек

- **Фреймворк**: Expo SDK 54 с React Native 0.81 (React 19, New Architecture); bare workflow — папка `android/` лежит в репозитории
- **Платформы**: iOS, Android и **веб** (`react-native-web` + Metro, развёрнут как `app.ai-budget.pl`)
- **Навигация**: Expo Router 6 (файловая маршрутизация)
- **Управление состоянием**: Zustand 4.5
- **Получение данных**: TanStack React Query 5.17
- **Локальная БД**: SQLite (`expo-sqlite`) с Drizzle ORM 0.29; на вебе — заглушка без операций
- **Хранилище ключ-значение**: MMKV для небольших сохраняемых настроек (порядок виджетов, быстрые действия, скрытые подсказки)
- **Аутентификация**: JWT с безопасным хранением

### Структура экранов

```
app/
├── (auth)/
│   ├── _layout.tsx
│   ├── login.tsx
│   ├── register.tsx
│   ├── verify-email.tsx
│   ├── forgot-password.tsx
│   └── reset-password.tsx
├── (tabs)/
│   ├── _layout.tsx
│   ├── index.tsx          # Главная панель
│   ├── expenses.tsx       # Список расходов
│   ├── budgets.tsx        # Управление бюджетами
│   ├── analytics.tsx      # Графики и отчёты
│   └── chat.tsx           # AI ассистент
├── account/
│   ├── [id].tsx           # Детали аккаунта
│   ├── create.tsx         # Создание аккаунта
│   ├── list.tsx           # Список аккаунтов
│   ├── join.tsx           # Присоединиться по инвайт-коду
│   └── invite.tsx         # Пригласить участников
├── budget/
│   ├── [id].tsx           # Детали бюджета
│   └── new.tsx            # Создать бюджет
├── expense/
│   ├── [id].tsx           # Детали расхода
│   ├── new.tsx            # Добавить расход
│   ├── receipt.tsx        # Сканер чеков
│   └── voice.tsx          # Голосовой ввод
├── income/
│   ├── [id].tsx           # Детали дохода
│   └── new.tsx            # Добавить доход
├── tags/
│   └── index.tsx          # Управление тегами
├── projects/
│   ├── index.tsx          # Список проектов
│   ├── [id].tsx           # Детали проекта и аналитика
│   └── new.tsx            # Создать проект
├── wallet/
│   ├── index.tsx          # Балансы кошелька
│   ├── exchange.tsx       # Обмен валют
│   ├── set-balance.tsx    # Установка баланса
│   ├── transfer.tsx       # Перевод между аккаунтами
│   ├── transfers.tsx      # История переводов с фильтрами
│   ├── exchanges.tsx      # История обменов с фильтрами
│   └── [id].tsx           # Детали перевода
├── debts/
│   └── index.tsx          # Экран долгов и займов с FAB
├── analytics/
│   └── drill-down.tsx    # Детализация графиков
├── calendar/
│   └── index.tsx          # Полноэкранный календарь с вкладками категорий/счетов/транзакций
├── reports.tsx             # Экспорт и отчёты
├── achievements.tsx       # Достижения и геймификация
├── story.tsx              # AI история расходов
├── fat-finder.tsx         # AI аудит расходов — поиск возможностей для экономии
├── scenario-simulator.tsx # Симулятор «что если»: слайдеры для прогноза накоплений на 3/6/12 мес
├── admin.tsx              # Панель администратора
├── settings/              # Экраны настроек (профиль, оформление, уведомления, боты, импорт, …)
├── get-started.tsx        # Онбординг при первом запуске
├── real-salary/           # Реальная зарплата (главный экран, настройка, параметры)
├── wrapped/               # Financial Wrapped — итоги года
├── shopping-list/         # Общие списки покупок
├── purchase-requests/     # Групповое согласование покупок
├── family-feed/           # Лента активности общего аккаунта
├── trip/                  # Кошелёк поездки (расчёт, платёжные данные, карта)
├── goals/                 # Цели накоплений
├── inflation-shield/      # Рекомендации «купить впрок»
├── price-history/         # Персональный индекс инфляции
├── alerts/                # Лента оповещений об аномалиях
├── subscriptions/         # Менеджер подписок (регулярные платежи пользователя)
├── help/                  # Встроенная справка (генерируется из user_docs/)
└── _layout.tsx            # Корневой layout
```

Дерево — выдержка; полный список даёт `ls apps/mobile/app`. У каждого нового экрана должен быть навигационный заголовок (название + назад), и ничто в `src/` не может импортировать из `app/`.

### Десктопный веб-слой

Веб-сборка мобильного приложения на Expo (`app.ai-budget.pl`) переключается на
десктопную раскладку при ширине окна **от 1024px** (`DESKTOP_MIN_WIDTH`, наряду с
`FACET_RAIL_MIN_WIDTH`, в `src/components/webLayout.constants.ts`). Это не второй
продукт — это те же экраны, те же хранилища, тот же API, но размещённые для мыши и
широкого окна, а не для пальца. Ниже этого порога, а также на нативных платформах,
отрисовка не меняется.

- **Разделение выполняется на уровне компонента и обеспечивается бандлером, а не
  веткой на уровне маршрута.** У каждого экрана остаётся один тонкий файл
  маршрута; соседний `*.web.tsx` решает, мобильная это раскладка или десктопная,
  исключительно по ширине, а `*Mobile.tsx` хранит JSX телефона в единственном
  определении, которое импортируют оба платформенных файла. Ничто под `src/` не
  может импортировать что-либо из `app/`.
- **`WebShell` / `WebTopBar` / `WebSidebar`** отвечают за обвязку (навигация в
  верхней панели, без левой колонки, один общий скролл страницы на экран). Ниже
  `DESKTOP_MIN_WIDTH` `WebShell` возвращает свои дочерние элементы без изменений —
  это механизм, который гарантирует, что отрисовка на телефоне не может разойтись,
  а не обещание вручную поддерживать её в актуальном состоянии.
- **Экраны с десктопной раскладкой на сегодня**: список транзакций (боковая
  панель фасетов со счётчиками, строки, сгруппированные по дням), главная панель,
  «Настройки» (двухпанельная оболочка — левая навигация плюс выбранный экран как
  правая панель) и чат (панель разговоров плюс ограниченная по ширине колонка для
  чтения).
- **Диалог размещает существующий компонент через ref-хендл и никогда не
  реализует редактирование заново.** Десктопный диалог «деталей» или «создания»
  вызывает тот же `triggerSave()` компонента, который уже вызывает мобильный
  маршрут, поэтому редактирование не может вести себя по-разному в зависимости от
  того, с какой платформы оно открыто.
- **Ни один компонент не рендерится в CI этого репозитория**
  (`react-test-renderer` отсутствует), поэтому любое правило, которое можно
  проверить численно — брейкпоинт, количество по фасету, дневной промежуточный
  итог — живёт в чистом, покрытом юнит-тестами модуле, и десктопный слой вызывает
  этот модуль, а не пересказывает правило инлайн.

Полный язык дизайна — включая ретроспективы по каждой волне и найденные ими
дефекты — находится в `docs/contracts/desktop-web-design-language.md`.

### Веб-сборка

Веб-сборка использует те же экраны и хранилища, что и нативная; всё различие структурное и живёт в соседних файлах `.web.ts(x)`, а не в ветвлениях на уровне маршрутов. На вебе SQLite — заглушка, поэтому хранилища загружаются из API (`docs/wiki/features/web-data-loading.md` — неудачная загрузка и успешная пустая загрузка никогда не должны оставлять одинаковое состояние); продуктовая телеметрия есть **только на вебе** (`telemetry.web.ts` → `POST /telemetry/events`, `docs/wiki/features/web-telemetry.md`); сборка устанавливается как PWA без service worker и показывает `<version>+<short sha>` из `EXPO_PUBLIC_BUILD_SHA`. Хостинг и ловушки деплоя: `docs/wiki/features/web-build-and-hosting.md`.

### Управление состоянием

Zustand хранилища управляют состоянием приложения:

| Хранилище | Назначение |
|-----------|------------|
| `useAuthStore` | Состояние аутентификации, токены, профиль |
| `useExpenseStore` | CRUD операции с расходами, фильтры |
| `useIncomeStore` | CRUD операции с доходами, помесячные итоги по валютам |
| `useBudgetStore` | Управление бюджетами, отслеживание прогресса |
| `useAccountStore` | Мультиаккаунтное управление, переключение |
| `useChatStore` | AI чат-диалоги |
| `useWalletStore` | Балансы кошелька, обмен валют, расчёт чистого капитала |
| `useExchangeRateStore` | Актуальные курсы обмена, базовая валюта, `convertedIncomeTotal`, `convertedExpenseTotal` |
| `useThemeStore` | Настройки темы, тёмный режим |
| `useWidgetVisibilityStore` | Управление видимостью виджетов главного экрана, сохраняется через MMKV |
| `useInsightsStore` | Загрузка AI инсайтов, кеширование, скрытие |
| `useTagStore` | CRUD тегов, привязка к расходам/доходам, AI-подсказки |
| `useProjectStore` | CRUD проектов, привязка расходов/доходов, архивирование |
| `useCategoryStore` | Управление категориями, загрузка из БД |
| `useGamificationStore` | Достижения, серии, XP/уровни, модалка нового значка |
| `useReportStore` | Генерация отчётов, дайджесты, резервные копии, email-настройки |
| `useDebtStore` | Отслеживание долгов — выданные/полученные, возвраты, вычисление статуса |
| `useGoalStore` | Отслеживание целей накоплений |
| `useInvestmentStore` | Сводка инвестиционного портфеля |
| `useEncryptionStore` | Состояние клиентского шифрования |
| `useSubscriptionStore` | Тариф подписки, лимиты, paywall |

Таблица — выдержка, а не опись: полный список даёт `ls apps/mobile/src/stores`, а соглашения об именовании описаны в `docs/wiki/mobile-app.md`. Файлы `*Actions.ts` / `*Sync.ts` / `*Progress.ts` в `src/stores/` — это модули функций, вынесенные из составного хранилища (`walletStore`, `authStore`, `budgetStore`, `expenseStore`), а не хранилища; `orderedVisibilityStore.ts` — фабрика, на которой построены `quickActionStore` и `widgetVisibilityStore`.

### Схема локальной базы данных

```typescript
// таблица expenses (расходы)
{
  localId: integer (PK, autoincrement),
  serverId: text (nullable),
  clientId: text (unique),
  accountId: text,
  categoryId: text,
  amount: real,
  discountAmount: real (nullable),
  currencyCode: text,
  description: text,
  date: text (ISO),
  time: text (nullable),
  locationLat: real (nullable),
  locationLng: real (nullable),
  notes: text (nullable),
  receiptUrl: text (nullable),
  isRecurring: integer (boolean),
  recurringId: text (nullable),
  source: text (manual|voice|ocr|import),
  isDeleted: integer (boolean),
  syncStatus: text (pending|synced|conflict),
  syncVersion: integer,
  createdAt: text,
  updatedAt: text
}

// таблица categories (категории)
{
  localId: integer (PK),
  serverId: text (nullable),
  accountId: text,
  name: text,
  icon: text,
  color: text,
  type: text (expense|income),
  isSystem: integer (boolean),
  parentId: text (nullable),
  isDeleted: integer (boolean),
  syncStatus: text,
  syncVersion: integer
}

// таблица budgets (бюджеты)
{
  localId: integer (PK),
  serverId: text (nullable),
  clientId: text (unique),
  accountId: text,
  name: text,
  amount: real,
  currencyCode: text,
  period: text (daily|weekly|monthly|yearly|custom),
  startDate: text,
  endDate: text (nullable),
  alertThreshold: integer (0-100),
  isActive: integer (boolean),
  isDeleted: integer (boolean),
  syncStatus: text,
  syncVersion: integer
}

// таблица incomes (доходы)
{
  id: text (PK),
  localId: text,
  serverId: text (nullable),
  userId: text,
  accountId: text,
  amount: real,
  currencyCode: text,
  description: text (nullable),
  notes: text (nullable),
  categoryId: text (nullable),
  date: integer (timestamp),
  createdAt: integer,
  updatedAt: integer,
  isDeleted: integer (boolean),
  syncStatus: text (pending|synced|conflict),
  syncVersion: integer
}

// таблица tags (теги)
{
  id: text (PK),
  serverId: text (nullable),
  accountId: text,
  name: text,
  color: text (nullable),
  icon: text (nullable),
  usageCount: integer (по умолч. 0),
  isDeleted: integer (boolean),
  syncStatus: text (pending|synced|conflict),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// таблица expense_tags (теги расходов)
{
  id: text (PK),
  expenseId: text,
  tagId: text,
  isDeleted: integer (boolean),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// таблица income_tags (теги доходов)
{
  id: text (PK),
  incomeId: text,
  tagId: text,
  isDeleted: integer (boolean),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// таблица projects (проекты)
{
  id: text (PK),
  localId: text,
  serverId: text (nullable),
  accountId: text,
  name: text,
  description: text (nullable),
  color: text (nullable),
  icon: text (nullable),
  startDate: integer (nullable),
  endDate: integer (nullable),
  budget: real (nullable),
  currencyCode: text (nullable),
  isArchived: integer (boolean),
  isDeleted: integer (boolean),
  syncStatus: text (pending|synced|conflict),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// таблица project_expenses (расходы проекта)
{
  id: text (PK),
  projectId: text,
  expenseId: text,
  isDeleted: integer (boolean),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// таблица expense_category_splits (разделение расходов по категориям)
{
  id: text (PK),
  expenseId: text,
  categoryId: text,
  amount: real,
  percentage: real,
  notes: text (nullable),
  isDeleted: integer (boolean),
  syncVersion: integer,
  createdAt: integer,
  updatedAt: integer
}

// таблица sync_queue (очередь синхронизации)
{
  id: integer (PK),
  entityType: text (expense|category|budget|tag|project|...),
  entityLocalId: integer,
  operation: text (create|update|delete),
  payload: text (JSON),
  createdAt: text,
  attempts: integer,
  lastError: text (nullable)
}
```

## Бэкенд API

### Технологический стек

- **Фреймворк**: NestJS 10.3
- **База данных**: PostgreSQL с Prisma ORM 5.8
- **Кэш**: Redis с ioredis 5.3
- **Аутентификация**: Passport JWT
- **Валидация**: class-validator, Zod
- **AI интеграция**: OpenAI SDK 4.24
- **Push-уведомления**: Expo Push API
- **Планировщик**: `@nestjs/schedule` (задачи `@Cron` — см. «Плановые задачи» ниже)
- **Оплата**: Stripe SDK (apiVersion закреплена)
- **Боты**: Telegraf (Telegram), Meta Cloud API (WhatsApp), Slack Web API
- **Дополнительно для аутентификации**: `google-auth-library` (Google ID-токены), `@simplewebauthn/server` (учётные данные восстановления)
- **Реальное время**: шлюз Socket.io для админ-панели
- **Ошибки**: `@sentry/node` 8 (ничего не делает без `SENTRY_DSN`)

### Структура модулей

```
src/
├── modules/
│   ├── auth/                    # Аутентификация (JWT)
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── jwt.strategy.ts
│   │   └── guards/
│   │       └── jwt-auth.guard.ts
│   ├── users/                   # Управление пользователями
│   │   ├── users.controller.ts
│   │   └── users.service.ts
│   ├── accounts/                # Мультиаккаунтная система
│   │   ├── accounts.controller.ts
│   │   ├── accounts.service.ts
│   │   └── dto/
│   ├── expenses/                # Учёт расходов
│   │   ├── expenses.controller.ts
│   │   ├── expenses.service.ts
│   │   └── dto/
│   ├── incomes/                 # Учёт доходов
│   │   ├── incomes.controller.ts
│   │   ├── incomes.service.ts
│   │   └── dto/
│   ├── budgets/                 # Управление бюджетами
│   │   ├── budgets.controller.ts
│   │   ├── budgets.service.ts
│   │   ├── budget-alert.service.ts
│   │   └── dto/
│   ├── categories/              # Управление категориями
│   │   ├── categories.controller.ts
│   │   └── categories.service.ts
│   ├── tags/                     # Управление тегами
│   │   ├── tags.controller.ts
│   │   ├── tags.service.ts
│   │   └── tags.module.ts
│   ├── projects/                 # Управление проектами
│   │   ├── projects.controller.ts
│   │   ├── projects.service.ts
│   │   └── projects.module.ts
│   ├── ai/                      # AI сервисы
│   │   ├── ai.controller.ts
│   │   ├── ai.module.ts
│   │   ├── embedding.module.ts
│   │   ├── services/
│   │   │   ├── chat.service.ts                 # Оркестратор жизненного цикла вызова OpenAI
│   │   │   ├── chat-conversation.service.ts    # Присутствие + CRUD разговоров
│   │   │   ├── chat-action-lifecycle.service.ts # Подтверждение / отклонение / отмена действий записи
│   │   │   ├── user-context-builder.service.ts # Сборка UserContext для промпта
│   │   │   ├── ai-tools.service.ts             # Диспетчер executeAction + кэш чтения
│   │   │   ├── ai-tool-schemas.ts              # схемы функций, только данные (список инструментов чата)
│   │   │   ├── ai-{expense,budget,debt-goal,shopping,undo}-tools.service.ts  # обработчики по доменам
│   │   │   ├── prompt-builder.service.ts       # Системный промпт, определение языка, i18n действий
│   │   │   ├── whisper.service.ts              # Транскрипция голоса
│   │   │   ├── ocr.service.ts                  # OCR чеков
│   │   │   ├── categorization.service.ts
│   │   │   ├── tag-suggestion.service.ts
│   │   │   ├── project-suggestion.service.ts
│   │   │   ├── receipt-category-split.service.ts
│   │   │   ├── receipt-finalizer.service.ts
│   │   │   ├── categorize-suggestions.service.ts / categorize-income-suggestions.service.ts
│   │   │   ├── geocoding.service.ts            # Nominatim, один DI-экземпляр (троттлинг на уровне экземпляра)
│   │   │   ├── goal-planner.service.ts
│   │   │   ├── embedding.service.ts
│   │   │   ├── model-resolver.ts
│   │   │   └── response-mode.helper.ts
│   │   └── utils/                              # Маппинг символов валют и др.
│   ├── analytics/               # Аналитика расходов
│   │   ├── analytics.controller.ts
│   │   └── analytics.service.ts
│   ├── insights/                # AI инсайты, истории, аномалии
│   │   ├── insights.controller.ts
│   │   ├── insights.service.ts
│   │   ├── ai-insights.service.ts    # Генерация инсайтов через GPT-4
│   │   ├── story.service.ts          # Генерация нарративных историй
│   │   ├── fat-finder.service.ts     # AI-аудит расходов (Pro)
│   │   ├── safe-to-spend.service.ts  # + safe-to-spend.util.ts (чистая формула)
│   │   ├── wrapped.service.ts        # + wrapped.util.ts (чистая сборка)
│   │   ├── inflation-shield*.ts      # движок «купить впрок», отслеживание, cron уведомлений
│   │   └── real-salary/              # Реальная зарплата: Eurostat HICP, классификатор COICOP, PDF-справка
│   ├── subscriptions/           # Подписки и AI использование
│   │   ├── subscriptions.service.ts
│   │   ├── guards/
│   │   │   ├── subscription-tier.guard.ts
│   │   │   └── ai-usage.guard.ts
│   │   └── decorators/
│   │       ├── require-tier.decorator.ts
│   │       └── track-ai-usage.decorator.ts
│   ├── admin/                   # Панель администратора
│   │   ├── admin.controller.ts
│   │   └── admin.service.ts
│   ├── wallet/                  # Мультивалютные кошельки
│   │   ├── wallet.controller.ts
│   │   ├── wallet.service.ts
│   │   └── wallet-currency.service.ts  # leaf-модуль: строка на каждую валюту счёта
│   ├── currency-exchange/       # Отслеживание обмена валют
│   │   ├── currency-exchange.controller.ts
│   │   ├── currency-exchange.service.ts
│   │   └── exchange-rate.service.ts
│   ├── exchange-rate-alerts/    # «Сообщить, когда EUR/PLN дойдёт до 4.35» — личный ресурс
│   │   ├── exchange-rate-alerts.controller.ts
│   │   ├── exchange-rate-alerts.service.ts
│   │   └── exchange-rate-alert.cron.ts   # раз в час, группирует по fromCurrency
│   ├── sync/                    # Синхронизация данных
│   │   ├── sync.controller.ts
│   │   └── sync.service.ts
│   ├── gamification/              # Достижения и серии
│   │   ├── gamification.module.ts
│   │   ├── gamification.controller.ts
│   │   ├── gamification.service.ts
│   │   ├── streak.service.ts
│   │   ├── achievement-definitions.ts
│   │   └── tracking-gap-reminder.cron.ts  # Ежедневный cron — напоминание при отсутствии расходов 3+ дней
│   ├── notifications/           # Push-уведомления (Expo)
│   │   ├── notifications.service.ts
│   │   └── shared-activity.service.ts
│   ├── reports/                   # Отчёты и дайджесты
│   │   ├── reports.module.ts
│   │   ├── reports.controller.ts
│   │   ├── reports.service.ts
│   │   ├── digest.service.ts
│   │   ├── report-scheduler.service.ts
│   │   ├── dto/index.ts
│   │   └── generators/
│   │       ├── csv-generator.ts
│   │       ├── pdf-generator.ts
│   │       └── excel-generator.ts
│   ├── backups/                   # Резервное копирование
│   │   ├── backups.module.ts
│   │   ├── backups.controller.ts
│   │   ├── backups.service.ts
│   │   └── dto/index.ts
│   ├── mail/                    # Email инфраструктура
│   │   └── mail.service.ts
│   ├── referrals/               # Реферальная программа
│   │   ├── referrals.controller.ts
│   │   ├── referrals.service.ts
│   │   └── referral-qualification.cron.ts
│   ├── import-wise/             # Импорт выписок Wise (CSV)
│   │   ├── import-wise.controller.ts
│   │   ├── import-wise.service.ts
│   │   └── dto/index.ts
│   ├── import-bank/             # Импорт выписок польских банков (CSV/PDF, реестр стратегий)
│   │   ├── import-bank.controller.ts
│   │   ├── import-bank.service.ts
│   │   ├── parsers/            # парсеры по банкам (mbank, pko, revolut, ing, millennium, pekao, erste, alior, universal)
│   │   ├── merchants/         # merchants-pl.ts подсказки бренд→категория
│   │   ├── mapping/           # сохранённые маппинги колонок
│   │   └── utils/             # polish-amount, polish-date, encoding, fx-pairing, pdf-text
│   ├── import-batches/         # История импортов + откат
│   │   ├── import-batches.controller.ts
│   │   └── import-batches.service.ts
│   ├── account-transfers/      # Переводы между аккаунтами
│   ├── debts/                  # Долги и займы, возвраты, cron напоминаний
│   ├── encryption/             # Управление ключами клиентского E2EE-шифрования
│   ├── app-versions/           # Контроль версий приложения (запрос обновления)
│   ├── health/                 # Публичная проверка работоспособности (SELECT 1)
│   ├── anomaly/                # Правило-based детекция аномалий при записи → лента AnomalyAlert
│   ├── price-history/          # Персональный индекс инфляции — индекс Ласпейреса по позициям чеков OCR
│   │   ├── price-history.module.ts
│   │   ├── price-history.controller.ts
│   │   └── price-history.service.ts
│   ├── shopping-list/          # Умный список покупок — общие offline-first списки + сравнение корзины (ABA-330)
│   │   ├── shopping-list.module.ts
│   │   ├── shopping-list.controller.ts
│   │   ├── shopping-list.service.ts
│   │   ├── restock-predictor.ts     # чистый predictRestock
│   │   ├── deal-detector.ts         # чистый detectDeals
│   │   └── shopping-reminder.cron.ts
│   ├── receipt-split/          # Разделение чека + публичные гостевые ссылки
│   │   ├── receipt-split.module.ts
│   │   ├── receipt-split.controller.ts   # эндпоинты плательщика /expenses/:id/receipt-split*
│   │   ├── guest.controller.ts           # публичные, без аутентификации /s/:token*
│   │   ├── receipt-split.service.ts
│   │   ├── split-calculator.ts           # чистые resolveItemSplit / resolveEqualSplit
│   │   └── helpers/                      # guest-page.ts, guest-page-i18n.ts
│   ├── telegram/                # Интеграция с Telegram ботом
│   │   ├── telegram.service.ts
│   │   ├── telegram-bot.service.ts
│   │   ├── telegram-bot.controller.ts
│   │   ├── telegram-link.service.ts
│   │   ├── types.ts
│   │   ├── handlers/
│   │   │   ├── chat.handler.ts
│   │   │   ├── command.handler.ts
│   │   │   ├── expense.handler.ts
│   │   │   ├── income.handler.ts
│   │   │   ├── voice.handler.ts
│   │   │   └── photo.handler.ts
│   │   └── helpers/
│   │       ├── format-telegram.ts
│   │       ├── parse-amount.ts
│   │       └── resolve-account.ts
│   ├── community-prices/       # Краудсорсинговая k-анонимная карта цен (чтение по умолчанию выключено)
│   ├── family-feed/            # Лента активности общего аккаунта + реакции
│   ├── investments/            # Инвестиционный портфель (см. раздел ниже)
│   ├── merchant-rules/         # Выученные правила «продавец → категория»
│   ├── purchase-requests/      # Групповое согласование покупок
│   ├── restore-credentials/    # WebAuthn-учётные данные восстановления (сессия на Android)
│   ├── slack/                  # DM-бот Slack, OAuth для нескольких workspace
│   ├── telemetry/              # Продуктовая телеметрия (только веб) + воронка для админки
│   ├── trip-settle-up/         # Балансы поездки и расчётные платежи
│   ├── user-subscriptions/     # Менеджер подписок (регулярные платежи пользователя) + cron продлений
│   ├── voice-digest/           # Еженедельный голосовой дайджест: факты, озвучка, TTS, реестр каналов, cron
│   └── whatsapp/               # Бот WhatsApp Business Cloud
│       ├── whatsapp-bot.service.ts
│       ├── whatsapp-bot.controller.ts
│       ├── whatsapp-client.service.ts
│       ├── whatsapp-link.service.ts
│       ├── handlers/
│       └── helpers/
├── common/
│   ├── bot-i18n/                # shared-messages.ts — словарь + createBotT() для всех трёх ботов
│   ├── cache/                   # CacheService (@Global-обёртка ioredis), RedisThrottlerStorage
│   ├── filters/
│   ├── middleware/
│   │   └── account-context.middleware.ts   # AccountContextGuard / AccountRoleGuard / ViewerBlockGuard
│   ├── types/
│   └── utils/                   # fire-and-forget.ts, paginate.ts, fx.ts, financial-month.ts, budget-projection.ts, …
├── database/
│   └── prisma.service.ts
├── global-prefix-exclusions.ts  # маршруты без /api/v1 (вебхуки, /s/*, /sl/*)
├── instrument.ts                # инициализация Sentry — импортируется первым в main.ts
└── main.ts
```

Дерево — это карта, а не опись: авторитетный список модулей — сама папка `apps/api/src/modules/` (его отражает список API-модулей в `CLAUDE.md`), а поведение и инварианты каждого модуля описывают доменные хабы в [`docs/wiki/`](../wiki/index.md).

### Сквозные паттерны бэкенда

- **Сигнатура сервиса**: `(accountId, userId, dto)`; каждый запрос Prisma фильтруется по `accountId`, взятому из проверенного гардом `X-Account-Id` — никогда из параметра пути или присланного клиентом поля личности.
- **Разрешённые id**: клиент может обращаться к строке по серверному PK или по своему локальному `clientId`; сервис разрешает его один раз и во всех последующих записях использует **разрешённый** PK (`docs/wiki/features/client-id-resolution.md`).
- **Побочные эффекты fire-and-forget** (семейная лента, проверки аномалий, геймификация, push-уведомления, вклад в цены сообщества): `void call().catch(logFireAndForget(this.logger, 'Class.method'))` из `common/utils/fire-and-forget.ts`, который пишет в лог на уровне `warn`. Голый `.catch(() => {})` запрещён — тихий сбой там не оставляет следов.
- **Неограниченные выборки в cron**: `paginateById(fetchPage, batchSize = 500)` из `common/utils/paginate.ts` читает `findMany` порциями в порядке `id` вместо загрузки всей таблицы; им пользуются все ежедневные cron уведомлений.
- **Примитивы Redis**: `CacheService` глотает ошибки Redis, кроме `incrementWindow(key, windowMs)` (лимиты, которые должны отказывать при сбое) и `setIfAbsent(key, ttlSec)` (`SET … NX`, возвращает `false` при недоступном Redis) — последний троттлит `LastActiveService.touch`, который `JwtStrategy.validate()` вызывает на каждом аутентифицированном запросе, чтобы `User.lastSyncAt` был настоящей отметкой последней активности.
- **Валюта отображения**: каждая серверная сумма или пересказ — в `user.currencyCode` пользователя, через `common/utils/fx.ts`; сумма без курса исключается и помечается `fxApproximate`, а не складывается без конвертации (`docs/wiki/features/display-currency-conversion.md`).
- **Общие пакеты во время выполнения — только типы**: у API нет шага сборки для `packages/*`, поэтому из `@budget/shared-*` можно делать `import type`, но нельзя импортировать значения (это обеспечивают правило ESLint и скрипт перед деплоем `check-no-shared-utils-runtime-import.sh`). Логика, нужная обеим сторонам, — намеренно продублированная пара: каноническая копия в `apps/api/src/common/utils/`, зеркало в `packages/shared-utils`, меняются вместе.
- **Маршруты вне `/api/v1`**: вебхуки и гостевые страницы перечислены один раз в `global-prefix-exclusions.ts`; гостевые поддеревья заданы шаблонами, чтобы новый гостевой маршрут не мог выпасть из списка.
- **Порядок маршрутов**: литеральный сегмент (`bulk`, `templates`, `settings/...`) должен объявляться раньше соседнего маршрута `:id`, иначе Express примет его за id.
- **Небольшие сервисы**: крупные сервисы разделены по естественным швам (чат, AI-инструменты, расходы, аномалии, админка); новая функция расширяет подходящий узкий сервис, а не раздувает оркестратор обратно.

### Плановые задачи

Все задачи — методы `@Cron` в процессе API (время серверное, в продакшене UTC):

| Расписание | Задача | Назначение |
|------------|--------|------------|
| каждые 30 с | `AdminGateway` | Рассылка живой статистики в админ-панель |
| каждую минуту | `AdminNotificationService` | Отправка запланированных уведомлений, срок которых настал |
| каждый час (`0 * * * *`) | `exchange-rate-alert.cron.ts` | Проверка отслеживаемых курсов, сгруппированных по базовой валюте |
| каждый час в :05 | `voice-digest.cron.ts` | Отправка еженедельных голосовых дайджестов, срок которых настал в часовом поясе пользователя |
| ежедневно в 03:00 | `referral-qualification.cron.ts`; очистка в `exchange-rate-alert.cron.ts`, `FamilyFeedService`, `shopping-reminder.cron.ts`, `inflation-shield-notify.cron.ts`, `report-scheduler.service.ts`, `telemetry-cleanup.cron.ts` | Квалификация рефералов; удаление истории курсов, старых событий ленты, журналов уведомлений, просроченных отчётов и телеметрии |
| 06:00 1-го и 15-го числа | `OfficialInflationService` | Обновление ставок Eurostat HICP для реальной зарплаты |
| ежедневно в 08:00 | `expense-recurring.cron.ts`, `subscription-renewal.cron.ts` (списание), `report-scheduler.service.ts` (еженедельные письма, в выбранный пользователем день недели) | Клонирование повторяющихся расходов, запись продлений подписок, еженедельные отчёты по e-mail |
| ежедневно в 09:00 | `debt-reminder.cron.ts`, `trip-settle-up-reminder.cron.ts`, `subscription-renewal.cron.ts` (напоминания) | Напоминания о сроках |
| 09:00 1-го числа | `report-scheduler.service.ts` | Ежемесячные дайджесты |
| ежедневно в 10:00 | `tracking-gap-reminder.cron.ts`, `shopping-reminder.cron.ts`, `trial-reminder.cron.ts` | Push-уведомления для вовлечения |
| ежедневно в 11:00 | `inflation-shield-notify.cron.ts` | Push-уведомления с рекомендациями «купить впрок» |

Авторитетный список — `grep -rn "@Cron(" apps/api/src`.

### Схема базы данных (PostgreSQL)

```prisma
// Перечисления
enum AccountType { personal, business, shared, investment, trip }
enum AccountRole { owner, editor, viewer }
enum InvitationStatus { pending, accepted, declined, expired }

model User {
  id                   String    @id @default(uuid())
  email                String    @unique
  passwordHash         String?   // null у аккаунта только через Google
  googleId             String?   @unique
  language             String    @default("en")
  inflationCountry     String?   // переопределение страны для реальной зарплаты
  name                 String
  currencyCode         String    @default("USD")
  timezone             String    @default("UTC")
  pushToken            String?
  notifyBudgetAlerts   Boolean   @default(true)
  notifySharedActivity Boolean   @default(true)
  isActive             Boolean   @default(true)
  defaultAccountId     String?
  isVerified           Boolean   @default(false)
  emailVerificationCode String?
  emailVerificationExpiresAt DateTime?
  createdAt            DateTime  @default(now())
  updatedAt            DateTime  @updatedAt

  expenses          Expense[]
  incomes           Income[]
  budgets           Budget[]
  categories        Category[]
  chatConversations ChatConversation[]
  budgetAlerts      BudgetAlert[]
  syncLogs          SyncLog[]
  ownedAccounts     Account[]
  accountMembers    AccountMember[]
  walletBalances    WalletBalance[]
  currencyExchanges CurrencyExchange[]
}

model Account {
  id           String      @id @default(uuid())
  name         String
  type         AccountType
  currencyCode String      @default("USD")
  ownerId      String
  icon         String?
  isActive     Boolean     @default(true)
  createdAt    DateTime    @default(now())
  updatedAt    DateTime    @updatedAt

  owner       User                @relation(fields: [ownerId], references: [id])
  members     AccountMember[]
  invitations AccountInvitation[]
  expenses    Expense[]
  incomes     Income[]
  budgets     Budget[]
  categories  Category[]
  syncLogs    SyncLog[]
  walletBalances    WalletBalance[]
  currencyExchanges CurrencyExchange[]
}

model AccountMember {
  id        String      @id @default(uuid())
  accountId String
  userId    String
  role      AccountRole
  joinedAt  DateTime    @default(now())

  account Account
  user    User

  @@unique([accountId, userId])
}

model AccountInvitation {
  id           String           @id @default(uuid())
  accountId    String
  invitedBy    String
  invitedEmail String?
  inviteCode   String           @unique
  role         AccountRole      @default(editor)
  status       InvitationStatus @default(pending)
  expiresAt    DateTime
  acceptedBy   String?

  account Account
}

model Category {
  id          String   @id @default(uuid())
  userId      String?
  accountId   String?
  name        String
  icon        String?
  color       String?
  type        String   @default("expense")
  isSystem    Boolean  @default(false)
  parentId    String?
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  user     User?
  account  Account?
  parent   Category?  @relation("CategoryHierarchy")
  children Category[] @relation("CategoryHierarchy")
  expenses Expense[]
  incomes  Income[]
  budgets  Budget[]

  @@unique([accountId, name, type])
}

model Income {
  id           String   @id @default(uuid())
  userId       String
  accountId    String
  clientId     String
  categoryId   String?
  amount       Decimal  @db.Decimal(12, 2)
  currencyCode String   @default("USD")
  description  String?
  notes        String?
  date         DateTime @db.Date
  isDeleted    Boolean  @default(false)
  syncVersion  Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  user     User
  account  Account
  category Category?

  @@unique([accountId, clientId])
  @@index([accountId, date(sort: Desc)])
}

model Expense {
  id             String   @id @default(uuid())
  userId         String
  accountId      String
  clientId       String
  categoryId     String?
  amount         Decimal  @db.Decimal(12, 2)
  discountAmount Decimal? @db.Decimal(12, 2)
  currencyCode   String   @default("USD")
  description    String?
  notes          String?
  date           DateTime @db.Date
  time           String?
  locationLat    Decimal? @db.Decimal(10, 8)
  locationLng    Decimal? @db.Decimal(11, 8)
  receiptUrl     String?
  receiptImage   Bytes?
  isRecurring    Boolean  @default(false)
  recurringId    String?
  source         String   @default("manual")
  isDeleted      Boolean  @default(false)
  syncVersion    Int      @default(0)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  user     User
  account  Account
  category Category?
  items    ExpenseItem[]

  @@unique([accountId, clientId])
  @@index([accountId, date(sort: Desc)])
}

model ExpenseItem {
  id            String   @id @default(uuid())
  expenseId     String
  description   String
  canonicalName String?  // нормализованное название товара, установленное OCR-сервисом или пользовательским псевдонимом (миграция 20260702160001)
  quantity      Decimal  @default(1) @db.Decimal(10, 3)
  unitPrice     Decimal  @default(0) @db.Decimal(12, 2)
  totalPrice    Decimal  @db.Decimal(12, 2)
  sortOrder     Int      @default(0)
  isDeleted     Boolean  @default(false)
  syncVersion   Int      @default(0)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  expense Expense
}

model ProductAlias {
  id            String   @id @default(uuid())
  accountId     String
  rawName       String
  canonicalName String
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  account Account @relation(fields: [accountId], references: [id])

  @@unique([accountId, rawName])
  @@map("product_aliases")
}

model Budget {
  id             String    @id @default(uuid())
  userId         String
  accountId      String
  clientId       String
  name           String
  amount         Decimal   @db.Decimal(12, 2)
  currencyCode   String    @default("USD")
  period         String    @default("monthly")
  startDate      DateTime  @db.Date
  endDate        DateTime? @db.Date
  alertThreshold Int       @default(80)
  isActive       Boolean   @default(true)
  isDeleted      Boolean   @default(false)
  syncVersion    Int       @default(0)
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  user     User
  account  Account
  category Category?
  alerts   BudgetAlert[]

  @@unique([accountId, clientId])
}

model BudgetAlert {
  id                  String   @id @default(uuid())
  budgetId            String
  userId              String
  thresholdPercentage Int
  triggeredAt         DateTime
  currentSpent        Decimal  @db.Decimal(12, 2)
  isRead              Boolean  @default(false)
  notificationSent    Boolean  @default(false)

  budget Budget
  user   User
}

model ChatConversation {
  id        String   @id @default(uuid())
  userId    String
  title     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user     User
  messages ChatMessage[]
}

model ChatMessage {
  id             String   @id @default(uuid())
  conversationId String
  role           String   // user, assistant, system
  content        String
  tokensUsed     Int?
  createdAt      DateTime @default(now())

  conversation ChatConversation
}

// Закрепление на каждого участника, а не колонка на ChatConversation — список
// разговоров неоднороден (в нём может быть чужой общий разговор), поэтому
// колонка либо лишала бы закрепления не-создателя, либо превращала бы
// закрепление одного участника в общую запись, которую никто другой не может
// отменить. Составной первичный ключ И ЕСТЬ уникальность
// «одно закрепление на человека на разговор» (отдельный уникальный индекс не нужен).
model ChatConversationPin {
  userId         String
  conversationId String
  pinnedAt       DateTime @default(now())  // миграция 20260907120000_add_chat_conversation_pins

  user         User             @relation(fields: [userId], references: [id], onDelete: Cascade)
  conversation ChatConversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@id([userId, conversationId])
  @@index([userId])
  @@map("chat_conversation_pins")
}

model SyncLog {
  id                 String   @id @default(uuid())
  userId             String
  accountId          String?
  entityType         String
  entityId           String
  operation          String
  clientVersion      Int
  serverVersion      Int
  conflictResolved   Boolean  @default(false)
  resolutionStrategy String?
  createdAt          DateTime @default(now())

  user    User
  account Account?
}

model WalletBalance {
  id            String   @id @default(uuid())
  accountId     String
  userId        String
  clientId      String
  currencyCode  String
  initialAmount Decimal  @db.Decimal(12, 2)
  isDeleted     Boolean  @default(false)
  syncVersion   Int      @default(0)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  account Account
  user    User

  @@unique([accountId, currencyCode])
  @@unique([accountId, clientId])
}

model CurrencyExchange {
  id           String   @id @default(uuid())
  accountId    String
  userId       String
  clientId     String
  fromCurrency String
  toCurrency   String
  fromAmount   Decimal  @db.Decimal(12, 2)
  toAmount     Decimal  @db.Decimal(12, 2)
  exchangeRate Decimal  @db.Decimal(12, 6)
  date         DateTime @db.Date
  notes        String?
  isDeleted    Boolean  @default(false)
  syncVersion  Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  account Account
  user    User

  @@unique([accountId, clientId])
}

model Tag {
  id          String   @id @default(uuid())
  accountId   String
  name        String
  color       String?
  icon        String?
  usageCount  Int      @default(0)
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  account     Account
  expenseTags ExpenseTag[]
  incomeTags  IncomeTag[]

  @@unique([accountId, name])
}

model ExpenseTag {
  id          String   @id @default(uuid())
  expenseId   String
  tagId       String
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  expense Expense
  tag     Tag

  @@unique([expenseId, tagId])
}

model IncomeTag {
  id          String   @id @default(uuid())
  incomeId    String
  tagId       String
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  income Income
  tag    Tag

  @@unique([incomeId, tagId])
}

model Project {
  id           String    @id @default(uuid())
  accountId    String
  clientId     String
  name         String
  description  String?
  color        String?
  icon         String?
  startDate    DateTime? @db.Date
  endDate      DateTime? @db.Date
  budget       Decimal?  @db.Decimal(12, 2)
  currencyCode String?
  isArchived   Boolean   @default(false)
  isDeleted    Boolean   @default(false)
  syncVersion  Int       @default(0)
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt

  account         Account
  projectExpenses ProjectExpense[]
  projectIncomes  ProjectIncome[]

  @@unique([accountId, clientId])
}

model ProjectExpense {
  id          String   @id @default(uuid())
  projectId   String
  expenseId   String
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  project Project
  expense Expense

  @@unique([projectId, expenseId])
}

model ProjectIncome {
  id          String   @id @default(uuid())
  projectId   String
  incomeId    String
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  project Project
  income  Income

  @@unique([projectId, incomeId])
}

model ExpenseCategorySplit {
  id          String   @id @default(uuid())
  expenseId   String
  categoryId  String
  amount      Decimal  @db.Decimal(12, 2)
  percentage  Decimal  @db.Decimal(5, 2)
  notes       String?
  isDeleted   Boolean  @default(false)
  syncVersion Int      @default(0)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  expense  Expense
  category Category
}

model Subscription {
  id               String   @id @default(uuid())
  userId           String   @unique
  tier             SubscriptionTier @default(free) // free, pro, business
  status           String   @default("active")
  aiRequestsUsed   Int      @default(0)
  aiCostUnitsUsed  Float    @default(0)
  periodStart      DateTime
  periodEnd        DateTime
  trialEndsAt      DateTime?
}

model GeneratedInsight {
  id               String   @id @default(uuid())
  accountId        String
  insightType      String   // anomaly_spike, category_comparison, trend_change, budget_burndown, savings_opportunity
  title            String
  description      String
  severity         String   // info, warning, critical
  chartConfig      Json
  actionSuggestion String?
  periodStart      DateTime
  periodEnd        DateTime
  isExpired        Boolean  @default(false)
  expiresAt        DateTime
  createdAt        DateTime @default(now())
}

model SpendingStory {
  id          String   @id @default(uuid())
  accountId   String
  periodLabel String
  periodStart DateTime
  periodEnd   DateTime
  blocks      Json     // StoryBlock[]
  summary     String
  expiresAt   DateTime
  createdAt   DateTime @default(now())
  @@unique([accountId, periodStart, periodEnd])
}
```

### Модели, не показанные выше

Блок выше — выдержка из основных таблиц. Источник истины — `apps/api/prisma/schema.prisma`; остальные модели по областям (подробности — на страницах wiki):

| Область | Модели |
|---------|--------|
| Аккаунты, аутентификация, пользователи | `UserPaymentMethod`, `RestoreCredential`, `UserEncryptionProfile`, `AccountEncryptionKey`, `SystemConfig`, `AdminAuditLog` |
| Транзакции и структура | `BudgetCategory`, `MerchantCategoryRule`, `ProductCategoryRule`, `AccountTransfer`, `TripExpenseShare`, `SettleUpTransaction`, `GeocodeCache` |
| Импорт | `ImportBatch`, `CsvImportMapping`, `BankStatementSignature` |
| Разделение чека | `ReceiptSplitParticipant`, `ReceiptSplitFlag` |
| Покупки | `ShoppingList`, `ShoppingListItem`, `ShoppingListTemplate`, `ShoppingListTemplateItem`, `ShoppingNotificationLog` |
| Цены и инфляция | `CommunityPriceObservation`, `CommunityStoreGeo`, `InflationShieldRecommendation`, `OfficialInflationRate`, `SalaryProfile` |
| Инсайты и оповещения | `AnomalyAlert`, `FatFinderReport`, `InsightNotificationLog`, `MonthlyDigestCache`, `GeneratedReport`, `ExchangeRateWatch` |
| Общие аккаунты | `FamilyFeedEvent`, `FeedReaction`, `PurchaseRequest`, `PurchaseRequestVote` |
| Цели, геймификация, рефералы | `SavingsGoal`, `GoalContribution`, `UserAchievement`, `UserStreak`, `Referral` |
| Оплата и использование | `UsageLog`, `UserSubscription` (регулярные платежи пользователя), `BackupHistory` |
| Уведомления | `NotificationLog`, `ScheduledNotification` |
| Боты | `TelegramLink`, `TelegramLinkCode`, `WhatsAppLink`, `WhatsAppLinkCode`, `SlackLink`, `SlackLinkCode`, `SlackInstallation` |
| Телеметрия и релизы | `TelemetryEvent`, `AppVersion` |

А также модели инвестиций, описанные в разделе «Инвестиционный портфель» ниже.

**Изменение поля в `schema.prisma` должно попадать в тот же коммит, что и его миграция.** Пропущенную миграцию в пайплайне ничто не ловит: линт, проверка типов, тесты и деплой проходят, `prisma migrate deploy` применять нечего, а первый же запрос, выбирающий новую колонку, падает в продакшене. `/health` выполняет `SELECT 1` и не касается таблиц приложения, поэтому мониторинг остаётся зелёным — единственный сигнал даёт Sentry (однажды так лёг список транзакций, ABA-558). Восстановление — через стандартный сервис `migrator`, а не ручную правку базы. Колонки именуются через `@map("snake_case")`.

## Синхронизация

### Стратегия

Приложение использует оптимистичную синхронизацию на основе версий с разрешением конфликтов по принципу «последняя запись побеждает».

### Поток синхронизации

```
┌─────────────────┐                    ┌─────────────────┐
│ Мобильный клиент│                    │     Сервер      │
└────────┬────────┘                    └────────┬────────┘
         │                                      │
         │  1. Пользователь создаёт расход      │
         │     в офлайн режиме                  │
         │  ┌───────────────────────────┐       │
         │  │ Сохранить в SQLite        │       │
         │  │ Добавить в sync_queue     │       │
         │  │ syncStatus = "pending"    │       │
         │  └───────────────────────────┘       │
         │                                      │
         │  2. Сеть доступна                    │
         │  ──────────────────────────────────► │
         │  POST /sync/push                     │
         │  X-Account-Id: <account-uuid>        │
         │  { changes: [...] }                  │
         │                                      │
         │                                      │  3. Обработка изменений
         │                                      │  ┌─────────────────────┐
         │                                      │  │ Проверка версий     │
         │                                      │  │ Применение изменений│
         │                                      │  │ Увеличение версий   │
         │                                      │  └─────────────────────┘
         │                                      │
         │  ◄────────────────────────────────── │
         │  { processed: [...], conflicts: [] } │
         │                                      │
         │  4. Обновление локального состояния  │
         │  ┌───────────────────────────┐       │
         │  │ Обновить serverId         │       │
         │  │ syncStatus = "synced"     │       │
         │  │ Удалить из очереди        │       │
         │  └───────────────────────────┘       │
         │                                      │
         │  5. Получение изменений с сервера    │
         │  ──────────────────────────────────► │
         │  GET /sync/pull?since=timestamp      │
         │                                      │
         │  ◄────────────────────────────────── │
         │  { expenses: [...], budgets: [...] } │
         │                                      │
         │  6. Слияние изменений с сервера      │
         │  ┌───────────────────────────┐       │
         │  │ Upsert по serverId        │       │
         │  │ Обработка конфликтов      │       │
         │  └───────────────────────────┘       │
         │                                      │
```

### Разрешение конфликтов

1. **Сравнение версий**: Каждая сущность имеет поле `syncVersion`
2. **Последняя запись побеждает**: По умолчанию побеждает последнее изменение
3. **Обнаружение конфликтов**: Если локальная и серверная версии расходятся, помечается как конфликт
4. **Стратегия разрешения**: Сохраняется в SyncLog для аудита
5. **Ручное разрешение**: Пользователь может выбрать версию (планируется)

### Массовые операции с расходами

`PATCH /expenses/bulk` (`BulkUpdateExpensesDto`) обеспечивает работу мобильного режима множественного выбора — массовое **удаление / смену категории / добавление тегов** одним запросом. Поскольку мобильный клиент может отправлять ещё не синхронизированные строки, и `ids` расходов, и `tagIds` разрешаются как по серверным PK, так и по локальным `clientId` через `OR: [{ id }, { clientId }]` (`Expense.clientId`, `Tag.clientId`), поэтому синхронизированные и несинхронизированные строки сопоставляются одинаково. При `isDeleted: true` выполняется мягкое удаление; иначе применяются `categoryId` и/или `tagIds` (теги добавляются).

## Импорт банковских выписок

### Импорт из банков (реестр стратегий)

Модуль `import-bank` импортирует выписки CSV/PDF через **реестр стратегий** парсеров по банкам. Каждый парсер в `parsers/*.parser.ts` реализует `BankParser { id, displayName, format?: 'csv'|'pdf', detect(), parse() }` и регистрируется в `registry.ts`.

- **Банки**: `mbank`, `pko`, `revolut`, `ing`, `millennium`, `pekao` (CSV) + `erste`, `alior` (PDF) + резервный `universal` маппинг колонок (`detect()` всегда возвращает `false`)
- **Видимые и скрытые** (список `BANKS` в мобильном): показываются Wise, mBank, PKO, Revolut, Erste (PDF), Alior (PDF), Other; ING / Millennium / Pekao есть в реестре, но скрыты до проверки на реальных выписках
- **Revolut** (`parsers/revolut.parser.ts`): CSV-экспорт `Type, Product, Started Date, Completed Date, Description, Amount, Fee, Currency, State, Balance`. Берутся только строки `State = COMPLETED`; `Amount` со знаком (отрицательное — расход), `Fee` уже включён; строки `EXCHANGE` объединяются в FX через `pairFxRows`
- **Поток** (`ImportBankService`): `decodeCsvBuffer` (авто-определение UTF-8 / Windows-1250 через `iconv-lite`) → выбор парсера (mappingId → bankId → сохранённый fingerprint → авто-определение) → нормализованные строки → `pairFxRows` (та же дата, противоположный знак, другая валюта) → `buildExternalRef` → дедупликация. PDF-выписки определяются по заголовку `%PDF`, текст извлекается через `pdf-parse` и направляется в PDF-парсеры (шаги CSV-заголовка/маппинга/fingerprint пропускаются)
- **Два слоя дедупликации** в `buildPreviewResponse`: (1) точное совпадение `externalRef` (повторный импорт того же файла); (2) совпадение по содержимому `(date, signedAmountCents, currency)` со всеми Expense/Income аккаунта независимо от источника (жадное 1-к-1, FX исключаются). Совпавшие строки помечаются `alreadyImported` и автоматически снимаются в предпросмотре
- **Ключ дедупликации**: `bank:<bankId>:<isoDate>:<signedAmountCents>:<sha256(normalize(desc)).slice(0,8)>`
- **Сохранённые маппинги**: таблица `csv_import_mappings` (`@@unique([accountId, headerFingerprint])`) хранит маппинг колонок, чтобы распознанный формат применялся автоматически при следующем импорте
- **Запрос банка**: `POST /import/bank/request-bank` пересылает опциональный файл-образец + название банка в **ops-чат Telegram** (`TELEGRAM_CHAT_ID`), но никогда пользователю

Эндпоинты защищены `JwtAuthGuard + AccountContextGuard`. Импорт Wise (`import-wise`) следует той же модели preview/commit + дедупликации по `externalRef`, эмитируя внутрикошельковые FX-строки как `CurrencyExchange`.

### История импортов и откат

Каждый commit Wise и банка создаёт строку `ImportBatch` (таблица `import_batches`) в той же транзакции и проставляет каждой созданной записи `importBatchId`.

- `GET /import/batches` возвращает последние 20 батчей; у каждого есть `canRollback` (`status === 'committed'` и в пределах 30-дневного окна)
- `DELETE /import/batches/:id` откатывает: устанавливает `isDeleted = true` и **очищает `externalRef`** у связанных строк (чтобы тот же файл можно было импортировать снова) и помечает батч `rolled_back`

## Интеграция с AI

### Выбор модели ИИ

Пользователь выбирает предпочтительную модель ИИ в Настройках → **Модель ИИ**. Настройка применяется глобально ко всем текстовым и vision-функциям ИИ (транскрипция Whisper исключена):

| Настройка | Модель | Max токенов | Множитель стоимости |
|-----------|--------|------------|---------------------|
| `fast` | `gpt-6-luna` | 1500 | ×0.75 |
| `balanced` (по умолчанию) | `gpt-6-luna` | 2000 | ×1.0 |
| `quality` | `gpt-6-sol` | 3000 | ×1.5 |

Множитель стоимости масштабирует расход AI-квоты. Например, при тарифе Free (50 запросов/месяц) запрос в режиме «quality» стоит 1.5 единицы, а в «fast» — 0.75 единицы.

**Реализация:** `apps/api/src/modules/ai/services/model-resolver.ts` — экспортирует `resolveAiModel(pref?)` и `getAiCostMultiplier(pref?)`. `AiUsageGuard` применяет множитель централизованно перед записью использования квоты.

### Сервисы

| Сервис | Модель OpenAI | Назначение |
|--------|---------------|------------|
| Транскрипция | `gpt-transcribe` (фиксировано) | Преобразование аудио в текст |
| Парсинг расходов | Выбранная пользователем | Извлечение данных о расходе из текста |
| Категоризация | Выбранная пользователем | Предложение категорий для расходов |
| Сканер чеков | Выбранная пользователем | Извлечение данных из изображений чеков (в т. ч. структурированного адреса магазина) |
| Геокодирование | — (OpenStreetMap/Nominatim) | Определение координат по адресу магазина с чека (структурированный запрос, кэш, fail-silent) |
| Чат ассистент | Выбранная пользователем | Финансовые советы и аналитика |
| AI Инсайты | Выбранная пользователем | Анализ паттернов, генерация карточек инсайтов |
| Генерация историй | Выбранная пользователем | Создание нарративных дашбордов о расходах |
| Инвестиционные инсайты | Выбранная пользователем | Анализ портфеля, риски концентрации, оповещения о производительности |
| Подсказки тегов | Выбранная пользователем | Подбор тегов по описанию расхода (сначала из истории, затем AI) |
| Подсказки проектов | Выбранная пользователем | Привязка расходов к проектам по датам и семантическому анализу |
| Авторазбивка чека по категориям | Выбранная пользователем | Отнесение каждой строки чека к категории (только названия, никогда суммы) — см. ниже |
| Категоризация без категории | Дешёвая модель, после правил продавцов | Подсказки категорий для расходов/доходов без категории; только чтение, свой суточный лимит (`AI_CATEGORIZE_MAX_PER_DAY`) — `docs/wiki/features/categorize-uncategorized.md` |
| AI-импорт выписок | Выбранная пользователем | Определение сопоставления колонок CSV/XLSX или извлечение строк PDF, когда ни один банковский парсер не подошёл — `docs/wiki/features/ai-statement-import.md` |
| Голосовой дайджест | Дешёвая модель + `gpt-audio-1.5` | Пересказ детерминированных фактов недели (вывод сверяется по числам, при сбое — шаблон) и озвучка — `docs/wiki/features/voice-digest.md` |
| Реальная зарплата | Дешёвая модель (только классификация) | Отнесение категорий к ценовым группам COICOP; сами показатели детерминированы — `docs/wiki/features/real-salary.md` |


### Авторазбивка чека по категориям

Раскладывает строки отсканированного чека по категориям расходов: поход в
супермаркет на 240 zł превращается в продукты + бытовую химию + алкоголь вместо
одной суммы. Считается один раз в момент сканирования, внутри OCR-воронки:
собственного эндпоинта нет, и ни на одном пути записи нет обращения к модели.
Поле `ReceiptExpense.categorySplits` присутствует **всегда** (пустой массив,
если разбивки нет), поэтому его получают все пути сканирования и все три бота.

**Цепочка классификации, от дешёвого к дорогому.** Сначала отвечают выученные
правила аккаунта — они бесплатны; к модели уходят только непокрытые ими строки.

- Правила лежат в `product_category_rules` и ключуются по **строке, напечатанной
  на самом чеке**, нормализованной до букв и цифр (пробелы, пунктуация, регистр
  и диакритика отбрасываются). Намеренно не по `canonicalName` от модели: та
  строка придумывается заново на каждом скане и нестабильна, из-за чего кэш не
  попадал, а противоречивые правила накапливались.
- Правила пишутся в момент **сохранения**, по той категории, с которой расход
  реально сохранился, — а не при сканировании, иначе брошенный скан обучал бы
  кэш.
- Ответ модели стоит одного обращения в счёт `AI_SPLIT_MAX_INFERENCES_PER_DAY`
  (по умолчанию 20 на аккаунт в сутки, счётчик в Redis, отдельно от месячной
  AI-квоты). Попадание в правило не стоит ничего.

**Модель никогда не выдаёт денег.** Она получает номер и название каждой строки
плюс **названия** категорий аккаунта, а возвращает только `{itemIndex,
categoryName}` — ни суммы, ни процента, ни итога в этом обмене нет. Ответ
проверяется по реальным названиям категорий и реальному диапазону номеров; всё
выдуманное отбрасывается, а не принимается на веру.

**Арифметика** — чистая функция `buildCategorySplits`, намеренно
продублированная пара (канонический экземпляр в
`apps/api/src/common/utils/receipt-category-split.ts`, зеркало в
`packages/shared-utils`, поскольку API не может импортировать этот пакет в
рантайме). Значения групп в копейках суммируются в итог чека точно, по
целочисленному построению.

**Гейт допуска** сравнивает `сумма строк − скидка + залог` с итогом и полностью
отказывается от разбивки, если расхождение больше 5%:

- *скидка* — корзинная: строки сохраняют полную цену, и только итог её
  учитывает. Распределяется по группам пропорционально их вкладу.
- *залог* — за возвратную тару (`kaucja`), печатается отдельным блоком, никогда
  не является позицией, но входит в сумму к оплате. Он никогда не
  распределяется по группам, как скидка, и никогда не забирает резидуал — обе
  эти поправки касаются только товарных групп, ещё до того, как депозит
  добавляется отдельной группой (см. ниже).

Отказ — это задуманный ответ, а не сбой: размазать необъяснённую разницу по
категориям пользователя хуже, чем оставить чек целым. Разбивка также требует
минимум двух различных категорий. Всё, что не покрыто размеченными строками
(неразмеченная позиция, округление), уходит в самую крупную группу.

**Депозит — тоже отдельная категория, а не только поправка в гейте.** Если чек
его сообщает, депозит добавляется отдельной точной группой — уже после того,
как скидка распределена по группам, а резидуал приписан крупнейшей, то есть
депозит не забирает долю ни от той, ни от другой поправки, — и засчитывается в
правило «минимум двух категорий» как при автоматической разбивке, так и при
ручной переразметке строки пользователем: чек, который иначе состоял бы из
одной категории (как правило, продуктов), теперь распадается на неё плюс
депозит. Название категории берётся из небольшой таблицы, зашитой прямо в API,
по одному слову на локаль (`Deposit`/`Kaucja`/`Pfand`/«Залог за тару»/…), и
определяется по языку **владельца аккаунта** — никогда сканирующего участника,
— так что общий аккаунт сходится на одной категории депозита независимо от
того, кто сканировал; если в аккаунте уже есть категория с таким же названием,
используется она, а не создаётся дубликат. Депозит намеренно никогда не идёт
через путь предложения категорий моделью, поэтому ему не нужно преодолевать
10%-й порог существенности, обязательный для предложенной категории: депозит
обычно составляет 1–2% чека и при таком пороге отбрасывался бы всегда, из-за
чего вся функция могла бы никогда не проявиться. Независимо от того, получилась
ли разбивка вообще, сумма депозита сохраняется прямо на расходе, поэтому она
видна даже на чеке, чьи позиции не сходятся с итогом достаточно точно для
разбивки.

**Перечитывание.** Извлечение невоспроизводимо: один и тот же чек с одним и тем
же промптом даёт разные суммы строк, а иногда и разное прочтение напечатанной
скидки. Когда описанная выше арифметика не сходится, тот же самый запрос
посылается **ещё один раз**, и остаётся то прочтение, которое сходится (ничья
или неизмеримое второе прочтение оставляют первое, поэтому перечитывание может
только спасти скан, но не ухудшить). Лишний вызов тратится лишь на скан, который
и так шёл к «без разбивки».

**Предложение категорий.** Если ни одна существующая категория не подходит к
группе строк, модель может предложить до трёх новых, названных на языке
владельца аккаунта. Ничего не создаётся, пока пользователь не сохранит:
брошенный скан оставляет справочник категорий нетронутым.

**Бюджеты эти разбивки намеренно игнорируют** и по-прежнему смотрят на
собственную категорию расхода — ровно так же, как для разбивок, сделанных
вручную. Их учитывает только аналитика по категориям.

Каждый скан пишет ровно одну строку `[CategorySplit]` с исходом (`few_lines`,
`no_categories`, `no_assignments`, `one_category`, `refused_by_arithmetic` или
`ok groups=N`).

### Поток данных

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│    Клиент    │────►│   Бэкенд     │────►│   OpenAI     │
│              │     │   (Прокси)   │     │    API       │
│              │◄────│              │◄────│              │
└──────────────┘     └──────────────┘     └──────────────┘

1. Клиент отправляет запрос на бэкенд
2. Бэкенд добавляет API ключ и контекст
3. Бэкенд вызывает OpenAI API
4. Ответ обрабатывается и возвращается
```

### Инъекция контекста

Чат ассистент получает контекст пользователя для персонализированных ответов:

```typescript
const context = {
  monthlySpending: number,        // Расходы за месяц
  budgetLimits: {                 // Лимиты бюджетов
    category: string,
    limit: number,
    spent: number
  }[],
  topCategories: {                // Топ категорий
    category: string,
    amount: number
  }[],
  recentExpenses: {               // Последние расходы
    description: string,
    amount: number,
    date: string
  }[]
};
```

Все пользовательские строковые поля (описания расходов, названия проектов, тегов, категорий, целей) санируются перед включением в промпт функцией `sanitizeForPrompt()` из `@budget/shared-utils`. Это защищает от атак типа prompt injection, при которых вредоносный текст, сохранённый в данных пользователя, мог бы перезаписать инструкции модели.

Контекст пользователя передаётся модели в виде структурно изолированного JSON-блока, ограниченного маркерами `--- USER FINANCIAL DATA ---` / `--- END USER FINANCIAL DATA ---`, что заставляет модель воспринимать его как данные, а не как инструкции.

### Общий AI-чат

Диалоги поддерживают опциональный групповой режим для общих аккаунтов (per-conversation opt-in). `ChatConversation` несёт `accountId` + `isShared`; история чата ограничена аккаунтом (`accountId = X-Account-Id AND (isShared OR userId = me)`).

- **Переключатель доступа**: `isShared` устанавливает **только создатель** — любой участник аккаунта может открыть/закрыть общий доступ к разговору, **который он создал** (через `PATCH /ai/chat/conversations/:id/shared` или `initialIsShared` в `chat()`). Эндпоинт проверяет `conversation.userId === вызывающий`, а не роль в аккаунте, поэтому изменить флаг чужого разговора нельзя (даже владельцу). Общие диалоги видны всем участникам; приватные остаются доступны только создателю
- **Упоминания**: сообщение с `@упоминанием` участника (`{userId}[]`, валидируется, себя исключает) **отключает AI** и отправляет push `chat_mention` (с учётом `notifySharedActivity`) каждому упомянутому участнику, который сейчас отсутствует; сообщение без упоминания получает обычный ответ AI
- **Присутствие**: отслеживается в Redis по ключу `chat:presence:{conversationId}:{userId}` (TTL 45с); мобильный опрашивает `…/poll?since=` каждые 4с, пока общий диалог в фокусе, и обновляет свой ключ присутствия
- **История для AI**: сообщение каждого участника предваряется санированным `[Name]: `, чтобы модель различала участников
- **Deep-link**: нажатие на push `chat_mention` переключает `accountId` и открывает диалог

### Набор инструментов AI-чата

Инструменты function calling чата описаны, только как данные, в `ai/services/ai-tool-schemas.ts`, а обрабатываются доменными провайдерами (`ai-expense-tools`, `ai-budget-tools`, `ai-debt-goal-tools`, `ai-shopping-tools`, `ai-undo-tools`) за тонким диспетчером `ai-tools.service.ts`. Файл схем и есть список — не храните их количество где-либо ещё. Инструменты записи проходят конвейер подтверждения/отклонения в `chat-action-lifecycle.service.ts` (закрыт для viewer); инструменты чтения выполняются сразу, с 10-минутным кэшем, который `invalidateExpenseChatCache` сбрасывает по каждому инструменту. См. `docs/wiki/ai-features.md`, `docs/wiki/features/chat-undo-last-action.md`, `docs/wiki/features/chat-spending-questions.md`.

## Уведомления

### Push-уведомления (Expo Push API)

Приложение использует Expo Push API для отправки push-уведомлений. Настройка Firebase не требуется.

**Типы уведомлений:**
- `budget_alert` — при превышении порога бюджета
- `spending_anomaly` — генерируется модулем `anomaly` (category spike, price increase, duplicate charge, recurring suggestion); ограничен 3 пушами на аккаунт в сутки
- `shared_expense` — при создании расхода участником в общем аккаунте
- `debt_reminder` — напоминание о предстоящем или просроченном долге
- `recurring_expense` — уведомление об авто-созданном рекуррентном расходе
- `subscription_renewal` — напоминание о продлении подписки или уведомление об авто-списании
- `chat_mention` — пользователь упомянут через @ в общем AI-разговоре
- `tracking_gap_reminder` — напоминание, когда расходы не записывались 3+ дней (отправляется на 3-й, 6-й, 9-й день…)
- `purchase_request_created` / `_voted` / `_approved` / `_rejected`, `trip_settle_up`, `account_invitation`, `shopping_reminder`, `shopping_deal`, `inflation_shield`, `split_payment_claimed`, `split_item_flagged`, `rate_watch_hit`, `voice_digest_disabled`

Авторитетный список — объединение `NotificationType` в `packages/shared-types/src/entities/primitives.ts`.

**Пользовательские настройки** (`GET/PATCH /users/me/notification-preferences`)
- `budgetAlerts` — управляет уведомлениями `budget_alert`
- `sharedActivity` — управляет уведомлениями `shared_expense` и `chat_mention`
- `debtReminders` — управляет уведомлениями `debt_reminder`
- `recurringExpenses` — управляет уведомлениями `recurring_expense`
- `subscriptionRenewals` — управляет уведомлениями `subscription_renewal`
- `anomalyAlerts` — управляет push-уведомлениями `spending_anomaly` от модуля аномалий (по умолчанию `true`)
- `trackingGap` — управляет уведомлениями `tracking_gap_reminder` (по умолчанию `true`)
- `purchaseRequests`, `tripSettleUp`, `shoppingReminders`, `shoppingDeals`, `inflationShield` — управляют push-уведомлениями соответствующих функций
- У разовых запросов действия (`account_invitation`, `split_payment_claimed`) переключателя намеренно нет

**Пакетная обработка:** Уведомления отправляются батчами по 100 сообщений.

### Интеграция с Telegram

Модуль Telegram предоставляет два сервиса:

1. **TelegramService** — служебные уведомления о системных событиях (регистрации, подписки, рефералы, запросы на новый банк), которые идут через **отдельного ops-бота** (`OPS_TELEGRAM_BOT_TOKEN`/`OPS_TELEGRAM_CHAT_ID`, необязательный префикс `OPS_PROJECT_NAME`) и полностью пропускаются, если эти переменные не заданы — никогда через пользовательского бота-ассистента
2. **TelegramBotService** — полнофункциональный пользовательский бот с ИИ-чатом, командами расходов/доходов, транскрипцией голоса и OCR чеков

**Архитектура бота:**
- **Middleware**: Разрешает `TelegramLink` → устанавливает `ctx.userState` (userId, accountId, conversationId) перед каждым обработчиком
- **Обработчики**: `ChatHandler` (ИИ-чат), `CommandHandler` (`/start`, `/link`, `/help`, `/unlink`, `/account`, `/newchat`, `/usage`, `/digest`), `ExpenseHandler` (`/expense`), `IncomeHandler` (`/income`), `CategoryHandler` (`/category`, `/categories`), `CategorizeHandler` (`/categorize`), `PurchaseRequestHandler` (голосование), `VoiceHandler` (транскрипция через Whisper), `PhotoHandler` (OCR чеков, исправление позиций и даты текстом до сохранения)
- **Незавершённое состояние в Redis**: данные подтверждения AI-действий (`telegram:pa:*`) и ожидающие чеки (`telegram:receipt:*`, `telegram:awaiting_date:*`) хранятся в `CacheService` с TTL, поэтому перезапуск при деплое больше не теряет подтверждение «в полёте»
- **Привязка аккаунтов**: 6-символьные коды с TTL 10 минут, хранятся в таблице `TelegramLinkCode`. Связь один-к-одному: Telegram пользователь ↔ Пользователь приложения
- **Автоматическое определение счёта**: хелпер `resolve-account.ts` определяет названия счетов в сообщениях пользователя и подменяет `accountId` для данного запроса (без постоянного переключения). Это позволяет пользователям запрашивать данные разных счетов, упоминая название (например, «Покажи расходы в Family»)
- **Webhook/Polling**: Использует webhook при установленном `TELEGRAM_WEBHOOK_URL` (входящие запросы должны нести `X-Telegram-Bot-Api-Secret-Token` = `TELEGRAM_WEBHOOK_SECRET`), иначе — long polling для разработки

### Интеграция с WhatsApp

Модуль WhatsApp — это `@Global()` бот на **Meta Business Cloud API**, работающий параллельно Telegram и переиспользующий те же общие сервисы (`ChatService`, `WhisperService`, `OcrService`, `ExpensesService`, `IncomesService`, `CategoriesService`, `SubscriptionsService`). Предоставляет тот же набор функций: AI-чат, транскрипция голоса и OCR чеков.

Ключевые отличия от Telegram:

- **Только webhook**: `POST /whatsapp/webhook` (исключён из глобального префикса `/api/v1` в `main.ts`). Режима polling нет
- **Проверка подписи**: HMAC-SHA256 по `req.rawBody` (ключ = `WHATSAPP_APP_SECRET`) на каждом входящем запросе
- **Состояние в Redis** (не в памяти): `wa:msg:{id}` (идемпотентность, 24ч), `wa:pa:{shortId}` (ожидающие действия, 1800с), `wa:receipt:{shortId}` + `wa:awaiting_date:{phone}`, `wa:cat:{shortId}`
- **ID колбэков используют разделитель `--`** (UUID содержат одиночный `-`)
- **Интерактивный UI**: `WhatsAppClientService.sendButtons` (макс. 3 × 20 симв.) / `sendList` (макс. 10 строк); markdown WhatsApp (`*bold*`, `_italic_`) через `markdownToWhatsApp`
- **Привязка аккаунта**: 6-символьный hex-код — мобильное показывает QR + deep link `wa.me/{phone}?text=link%20{code}`; `CommandHandler.handleLink` — единственная команда, принимаемая от непривязанного номера
- **Локализация**: 9 языков; общие строки берутся из `common/bot-i18n/shared-messages.ts` (см. «Общая локализация ботов» ниже), в `helpers/i18n.ts` остаются только тексты, специфичные для WhatsApp

### Email (Почта)

Модуль почты предоставляет инфраструктуру для отправки транзакционных email:
- **Шаблоны**: Приглашения, еженедельные отчёты, ежемесячные дайджесты
- **Планировщик** (`@nestjs/schedule`):
  - `processWeeklyEmails` — ежедневно в 08:00, отправляет еженедельные сводки пользователям Business-тарифа
  - `processMonthlyDigests` — 1-го числа каждого месяца, отправляет ежемесячные дайджесты пользователям Pro+
  - `cleanupExpiredReports` — ежедневно в 03:00, удаляет истёкшие отчёты

### Интеграция со Slack

DM-бот с тем же набором функций, что у Telegram и WhatsApp, только через вебхуки (`POST /slack/events`, `POST /slack/interactivity`, оба вне `/api/v1`), проверяемые HMAC-схемой Slack `v0=` над сырым телом (`SLACK_SIGNING_SECRET`). Установка в несколько workspace идёт через `GET /slack/install` → `GET /slack/oauth/callback`; bot-токен каждого workspace хранится в `SlackInstallation` в зашифрованном AES-256-GCM виде (`SLACK_TOKEN_ENC_KEY`). Две ловушки: входной фильтр должен пропускать `subtype === 'file_share'` (его несёт каждый загруженный файл — чеки, голос, PDF), а `chat.update` плейсхолдера не должен передавать `blocks`. Для загрузки аудио голосового дайджеста нужен scope `files:write` (без него дайджест приходит текстом). Подробности: `docs/wiki/slack-bot.md`.

### Общая локализация ботов

`common/bot-i18n/shared-messages.ts` содержит словарь, общий для всех трёх ботов (ошибки, подтверждения, пункты меню, тексты работы с категориями), на девяти языках, и фабрику `createBotT(messages, { markup, defaultParams })`. Каноническая разметка — HTML (`parse_mode` Telegram); `markup: 'markdown'` переводит её в синтаксис WhatsApp/Slack при чтении, а `defaultParams` подставляет плейсхолдеры платформы вроде `{{platform}}`. `helpers/i18n.ts` каждого бота — это `{ ...sharedMessages, ...platformMessages }`, и в нём остаются только действительно платформенные тексты. Новая строка, нужная двум и более ботам, идёт в общий файл.

### Голосовой дайджест

Еженедельная голосовая заметка по желанию пользователя (текст — рядом), подводящая итог последних семи дней аккаунта и отправляемая через тот бот, который пользователь привязал. `VoiceDigestCron` запускается каждый час и спрашивает `isDue` для каждого включившего дайджест пользователя в его часовом поясе (день и час — из `GET/PATCH /users/me/voice-digest`). Факты считаются детерминированно (`voice-digest-facts.service.ts` → чистая `assembleDigestFacts`); дешёвая модель только пересказывает их, и её вывод отбрасывается, если в нём появилось число, которого нет в фактах; `tts.service.ts` его озвучивает.

Доставка идёт через **реестр каналов**: `DigestChannelRegistry` сопоставляет `VoiceDigestChannel` (`telegram`, `whatsapp`, `slack`) с `DigestSender` (`send`, `isLinked`, `accountIdFor`). Каждый модуль бота регистрирует свой отправитель (`modules/<bot>/digest/*.sender.ts`) в `onModuleInit`, поэтому `VoiceDigestModule` никогда не импортирует модули ботов. Отправитель бросает `DigestBlockedError`, если пользователь заблокировал бота (дайджест отключается, push `voice_digest_disabled` объясняет почему), или `DigestUnavailableError`, если канал сейчас не может доставить сообщение. До пользователя вне 24-часового окна WhatsApp можно достучаться только одобренным шаблоном, поэтому WhatsApp предлагается, только когда задан `WHATSAPP_DIGEST_TEMPLATE`. Подробности: `docs/wiki/features/voice-digest.md`.

## Аналитика и обнаружение аномалий

Модуль Insights предоставляет:

1. **Аномалии расходов**: Сравнивает расходы текущего месяца по категориям со средним за 3 месяца. Категории с увеличением >30% помечаются.
2. **Прогнозы бюджетов**: Прогнозирует даты исчерпания бюджетов на основе ежедневного темпа расходов и проецирует итоговые суммы на конец периода.

### Проактивные оповещения об аномалиях (модуль `anomaly`)

Модуль `anomaly` (37-й API-модуль) запускает **rule-based детекцию при записи** и сохраняет результаты в таблицу `anomaly_alerts`. В отличие от пассивного эндпоинта Insights, оповещения доставляются пользователям в момент возникновения события.

**4 детектора:**

| Детектор | Условие срабатывания |
|----------|---------------------|
| `category_spike` | Сумма по категории расхода за текущий календарный месяц (в разрезе валюты) на ≥30% выше среднего за предыдущие ≥2 месяца. Бюджет не требуется. |
| `price_increase` | Активная отслеживаемая подписка (`UserSubscription`, по нормализованному имени) или серия `recurringId` списывает **более чем на 10%** больше, чем раньше, в той же валюте. |
| `duplicate_charge` | Тот же **плательщик** (мерчант, либо описание, если мерчанта нет) + сумма + валюта в пределах **±1 календарного дня**; пары из одного импорта исключаются. |
| `recurring_suggestion` | 3+ списания одинаковой суммы у **неотслеживаемого** мерчанта с регулярным интервалом (месяц 25–35 дней / неделя 6–8 дней); срабатывает один раз на мерчанта. |

**Дедупликация:** каждое оповещение имеет детерминированный `dedupKey` с ограничением `@@unique([accountId, dedupKey])` — одно и то же событие не может создать дублирующиеся строки ни при повторной попытке, ни при гонке.

**Лимит push-уведомлений:** не более 3 `spending_anomaly` пушей на аккаунт в сутки; дополнительные оповещения записываются в ленту, но не отправляются. Управляется настройкой уведомлений `anomalyAlerts` (`user.notifyAnomalyAlerts`, по умолчанию `true`).

**Хуки:** `ExpensesService.create` вызывает `AnomalyService.analyzeExpense(expense)` синхронно после фиксации строки расхода. Коммит импорта (`import-wise`, `import-bank`) вызывает `AnomalyService.analyzeExpenseBatch(expenses)` асинхронно (fire-and-forget), чтобы не снижать пропускную способность импорта.

**API:** `GET /alerts`, `PATCH /alerts/read-all`, `PATCH /alerts/:id/read`, `DELETE /alerts/:id` — все под `JwtAuthGuard + AccountContextGuard`; эндпоинты записи защищены `ViewerBlockGuard`.

## Безопасная сумма трат (Safe-to-Spend)

Модуль `insights` (ABA-293) рассчитывает единое число «сколько можно безопасно потратить сегодня», которое одновременно приводит в действие hero-число на главном экране и функцию `check_affordability` в AI-чате — одна формула, два потребителя.

### Принцип работы

1. **Формула**: `safeToSpendToday = max(0, (walletBalance + expectedIncome − obligations − buffer) / daysRemaining)`, где `buffer` в v1 равен `0`.
2. **Входные данные**: текущий баланс кошелька (`WalletService.getSummary`), предстоящие списания по подпискам (активные строки `UserSubscription`, спроецированные вперёд в пределах горизонта), предстоящие регулярные расходы (та же логика группировки, что у cron-задачи регулярных расходов — последняя строка на `recurringId`, следующая дата списания), взносы по целям, идущим по графику (линейный темп до дедлайна каждой цели), и предполагаемый ежемесячный доход (эвристика по циклу 25–35 дней на основе 90-дневной истории доходов — тот же детектор, что используется для аномалии `recurring_suggestion`).
3. **Горизонт**: `min(конец текущего календарного месяца, дата следующего ожидаемого дохода)`, но не менее 1 дня.
4. **Валюта**: все входные суммы конвертируются в валюту отображения аккаунта через `getRatesSafe`/`convertAmount`, с флагом `fxApproximate`, если курс устарел или отсутствует.
5. **Переиспользование**: чистая функция-формула (`computeSafeToSpend`) — это **намеренно продублированная пара**, по той же схеме, что `financial-month.ts` и `receipt-category-split.ts`: сервис импортирует собственную каноническую копию из `apps/api/src/modules/insights/safe-to-spend.util.ts`, а зеркало в `packages/shared-utils`, которое поддерживается вручную, импортирует офлайн-фолбэк мобильного приложения (`useSafeToSpend.ts`). Это **не** одна общая функция: у API нет шага сборки для workspace-пакетов, поэтому runtime-импорт `@budget/shared-utils` из `apps/api/src` роняет прод в цикл перезапусков с `ERR_UNSUPPORTED_DIR_IMPORT` — именно поэтому `scripts/check-no-shared-utils-runtime-import.sh` валит деплой на таком импорте. Меняешь одну копию — меняй и вторую.

### Кеширование

Результат кешируется в Redis под ключом `sts:{accountId}:{baseCurrency}`, TTL 300 с. Миграция базы данных не требуется — всё вычисляется из уже существующих таблиц (кошелёк, подписки, регулярные расходы, цели, история доходов).

### Интеграция с AI-чатом

`check_affordability(amount, currencyCode?, description?)` — это **функция чтения** в AI-чате (без подтверждения), возвращающая детерминированный вердикт `AffordabilityVerdict` — `affordable: boolean` плюс `reasonCode` (`within_safe`, `within_available_tight`, `over_available`, `delays_goal`, `wait_until_income`). Модель дословно озвучивает вердикт, а не формирует собственное суждение.

### Интеграция с мобильным приложением

- **Хук `useSafeToSpend`** + кешируемый в MMKV `insightsStore.loadSafeToSpend()` — мгновенная отрисовка из кеша.
- **Hero-число на главном экране**: нажатие открывает bottom sheet с разбивкой по каждой входной величине, участвующей в расчёте.
- **Виджет `safeToSpend`** на главном экране (`WidgetKey`).
- Результат `check_affordability` в чате отображается как чип «да/нет» с `reasonCode`.

### API эндпоинты

`GET /insights/safe-to-spend` — под `JwtAuthGuard + AccountContextGuard`. `SubscriptionTierGuard` не используется — доступно на бесплатном тарифе.

## Financial Wrapped (итоги года)

Модуль `insights` (ABA-336) собирает годовой обзор в стиле Spotify Wrapped полностью из уже существующих данных — без новых таблиц и без затрат на LLM для самих цифр.

### Принцип работы

1. **Сборка**: чистая, покрытая unit-тестами функция `assembleWrapped` (`wrapped.util.ts`, по образцу `safe-to-spend.util.ts`) строит упорядоченный список карточек `WrappedCard` (discriminated union) — `intro`, `total_tracked`, `top_merchant` (по числу визитов, при равенстве — по сумме трат), `biggest_month`, `top_category`, `category_mix`, `receipts_scanned` (расходы из OCR/уведомлений), `savings` (чистая сумма + норма сбережений + сравнение год-к-году), `personal_inflation` (переиспользует скользящий 12-месячный индекс Персонального индекса инфляции, только для текущего/предыдущего года) и `streak` (из `StreakService` модуля геймификации). В результат попадают только карточки, подкреплённые реальными данными.
2. **Порог данных**: `hasEnoughData: false` (с пустым списком карточек), если за год у аккаунта меньше 5 отслеживаемых строк, либо если аккаунт использует полное сквозное шифрование (tier-2).
3. **Валюта**: каждая сумма конвертируется в валюту отображения пользователя через `getRatesSafe`/`convertAmount`, с флагом `fxApproximate`, если курс недоступен (в этом случае сумма исключается из соответствующей суммы, а не показывается неверно).
4. **`wrapped.service.ts`** — тонкая IO-обёртка вокруг `assembleWrapped`: она получает сырые строки из базы и передаёт их в чистую функцию, благодаря чему основная логика тестируется unit-тестами без базы данных.

### Кеширование

Результат кешируется в Redis под ключом `wrapped:{accountId}:{baseCurrency}:{year}`, TTL 3600 с. Параметр запроса `year` ограничивается диапазоном `[2000, текущий год]`.

### Интеграция с мобильным приложением

- **Хук `useWrapped`** + `api.getWrapped(year)`.
- **`app/wrapped/index.tsx`**: полноэкранная свайпаемая колода карточек с градиентом — реализована без единого нового нативного модуля (постраничный `ScrollView` + `expo-linear-gradient`), с индикаторами прогресса и переключателем скрытия сумм.
- **Шеринг**: текстовый шеринг (`Share.share`), собранный из i18n-строк `wrapped.share*`, а также **шеринг-изображение** — `WrappedShareCard.tsx` рендерит скрытый `react-native-webview` с самодостаточным HTML/canvas story-изображением (1080×1920), экспортирует его в PNG через `canvas.toDataURL` и делится через `expo-sharing`; на вебе и при любой ошибке — откат на текстовый шеринг.
- **Точка входа**: баннер на вкладке Аналитика.

### API эндпоинты

`GET /insights/wrapped?year=YYYY` — под `JwtAuthGuard + AccountContextGuard`. `SubscriptionTierGuard` не используется — бесплатно, ради возможности шеринга (тот же прецедент, что у Safe-to-Spend).

## Персональный индекс инфляции

Модуль `price-history` (ABA-307) рассчитывает индекс цен Ласпейреса по позициям чеков аккаунта, позволяя пользователям отслеживать изменение цен в собственной «продуктовой корзине» без каких-либо затрат на AI.

### Принцип работы

1. **Захват данных**: OCR-сервис (`ocr.service.ts`) устанавливает поле `ReceiptItem.canonicalName` для каждой позиции отсканированного чека с помощью эвристики `buildCanonicalNameFallback(description)`. Пользовательские псевдонимы (таблица `product_aliases`, `@@unique([accountId, rawName])`) могут переопределять необработанные имена OCR в чистое каноническое представление.
2. **Хранение**: `ExpenseItem.canonicalName` (миграция `20260702160001_add_expense_item_canonical_name`) сохраняет разрешённое каноническое имя рядом с исходным полем `description`.
3. **Расчёт индекса**: `PriceHistoryService.getInflationIndex(accountId, period)` извлекает самые ранние и последние цены за единицу по каждому каноническому товару за период, рассчитывает индекс Ласпейреса (`Σ(p₁ × q₀) / Σ(p₀ × q₀)`) и кеширует результат в Redis (`ph:{accountId}:{period}`, TTL 300 с).
4. **Управление товарами**: Пользователи могут просматривать историю цен по товарам, создавать/обновлять псевдонимы rawName→canonicalName и объединять дублирующиеся варианты товаров (5 эндпоинтов, все на бесплатном тарифе, операции записи защищены `ViewerBlockGuard`).

### Таблицы базы данных

- `expense_items.canonical_name TEXT` — nullable-колонка, добавленная в существующую таблицу `expense_items` (миграция `20260702160001`)
- `product_aliases` — новая таблица: `id`, `accountId`, `rawName`, `canonicalName`, `createdAt`, `updatedAt`; `@@unique([accountId, rawName])` (миграция `20260702160002_add_product_aliases`)

### Интеграция с мобильным приложением

- **`priceHistoryStore.ts`**: server-only хранилище Zustand (без кеша SQLite — цены требуют консистентности между устройствами)
- **`priceHistory.api.ts`**: методы API-клиента для всех 5 эндпоинтов
- **`InflationIndexSection`**: компонент на вкладке Аналитика, отображающий текущее значение индекса и изменения цен по товарам
- **`app/settings/products.tsx`**: экран управления псевдонимами товаров; доступен из хаба справочных данных

### API эндпоинты

`GET /price-history`, `GET /price-history/products`, `PATCH /price-history/products/alias`, `DELETE /price-history/products/alias/:rawName`, `POST /price-history/products/merge` — все под `JwtAuthGuard + AccountContextGuard`; операции записи защищены `ViewerBlockGuard`. `SubscriptionTierGuard` не используется — доступно на бесплатном тарифе.

## Inflation Shield (щит от инфляции)

Модуль `insights` (ABA-346) строится поверх рядов цен по товарам из Персонального индекса инфляции, прогнозирует, какие отслеживаемые товары скоро подорожают, и рекомендует закупить их впрок **прямо сейчас**, а также отслеживает, сколько денег эта рекомендация реально сэкономила. Полностью детерминированный расчёт — без затрат на AI.

### Принцип работы

1. **Движок прогнозирования** (`inflation-shield.util.ts`, чистые unit-тестированные функции): `forecastProductTrend` выполняет регрессию методом наименьших квадратов по окну `SHIELD_FORECAST_LOOKBACK_WEEKS` (12 недель), с проверкой минимального временного охвата (`minSpanDays`, 14 дней) и флагом `hasSignal` для товаров с недостаточной историей. `estimateCadenceDays` вычисляет типичную периодичность покупки товара. `isStockpileable` консервативно исключает скоропортящиеся товары с коротким циклом покупки (например, молоко) ниже `SHIELD_MIN_CADENCE_DAYS` (14 дней) и молчит при неизвестной периодичности, а не гадает.
2. **Рекомендация**: `recommendStockUp` рассчитывает количество для закупки впрок как недельное потребление × `min(горизонт, SHIELD_MAX_STOCK_WEEKS)` (8 недель), с ограничением `SHIELD_MAX_UNITS` (12 единиц). `projectedSaving` намеренно **уменьшена вдвое** — используется модель «наполовину пройденной линейной рампы» избежанных затрат `(projectedPrice − currentPrice) / 2 × quantity`, а не полный разрыв цены на конец горизонта, поскольку пользователь не будет держать каждую единицу товара до момента полного роста цены.
3. **Сборка результата**: `assembleShield` оставляет только товары, дорожающие как минимум на `SHIELD_MIN_MONTHLY_RISE_PCT` (5%) в месяц, пригодные для запаса впрок и имеющие ≥3 ценовые точки (`SHIELD_MIN_POINTS`). Все суммы конвертируются в валюту отображения аккаунта (с флагом `fxApproximate`), а общий прогнозный процент по корзине взвешивается только по товарам с `hasSignal: true`. Все пороги настраиваются через переменные окружения `SHIELD_*`, значения по умолчанию — в `SHIELD_DEFAULTS`.
4. **Источники данных**: `PriceHistoryService.getProductTrends(accountId)` отдаёт ряд цен по каждому товару (переиспользуя приватную выборку строк Персонального индекса инфляции); `SafeToSpendService.compute` отдаёт флаг `affordableToday` для каждой позиции (стоимость закупки впрок ≤ прогнозируемый доступный остаток «безопасно потратить»).
5. **Охват**: Plan 1 — **только персональные данные**. Движок принимает необязательные community-поля `store`/`currentBestPrice`, но интеграция community-буста (подбор самого дешёвого магазина через `CommunityPriceService`) отложена до валидации анти-Sybil-защиты Community Price Map и включения её read kill-switch.

### Отслеживание реализованной экономии

Отдельный листовой модуль `InflationShieldTrackingService` работает только через Prisma (без сервисных зависимостей) и импортируется одновременно `InsightsModule` и `ExpensesModule`, оставаясь свободным от циклических зависимостей:

- **`recordRecommendations`**: делает снимок текущего набора рекомендаций один раз за `(accountId, canonicalName, periodMonth)` — идемпотентно, через create + перехват `P2002` вне какой-либо транзакции, поэтому побеждает первый снимок месяца.
- **`reconcilePurchase`**: запускается из пост-создающего хука `ExpensesService.create` (инъекция `@Optional()`, тот же паттерн fire-and-forget, что и у `familyFeed`/`communityPrices`) при создании нового расхода. Сопоставляет рекомендацию со статусом `active` по точному `canonicalName`, количеству ≥ половины рекомендованного и календарному дню (`expense.date >= floor(recommendedAt)`) — но никогда не сравнивает цены между разными валютами. При совпадении рекомендация помечается `acted`, и в `savedSoFar` зачисляется пропорциональная доля `projectedSaving`.
- **`getShield`** запускает `recordRecommendations` в фоне перед заполнением кеша Redis и возвращает реальный, просуммированный с конвертацией валют `savedSoFar` (с флагом `fxApproximate`, если хоть одна засчитанная рекомендация потребовала конвертации).
- **Инвалидация кеша**: новый расход сбрасывает и ключи `shield:{accountId}:*`, и ключ кеша AI-инструмента `chat:get_inflation_shield:*`, чтобы щит никогда не отдавал устаревшие данные сразу после закупки впрок.

### Таблицы базы данных

- `inflation_shield_recommendations` — снимок рекомендаций по `(accountId, canonicalName, periodMonth)`, с enum `ShieldStatus` (`active` | `acted` | `expired`).

### Интеграция с AI-чатом

`get_inflation_shield` — это **функция чтения** в AI-чате (не входит в `isWriteAction` — выполняется немедленно через кешируемый/озвучиваемый путь чтения, как `get_expenses`/`get_budget_status`). Параметров не принимает. Промпт указывает модели передавать числа дословно, подавать экономию как **оценку** и всегда использовать `baseCurrency` из ответа, а не `currencyOriginal` отдельной позиции.

### Интеграция с мобильным приложением

- **`inflationShieldStore`**: server-only Zustand-хранилище с кешем в MMKV — мгновенная отрисовка из кеша, сохранение последнего известного состояния при ошибке запроса, без гейта апгрейда (функция бесплатная).
- **Хук `useInflationShield`** + `api.getInflationShield()`.
- **`InflationShieldWidget`**: виджет на главном экране (`WidgetKey: 'inflationShield'`, идёт после `safeToSpend`); скрывается при отсутствии данных.
- **`app/inflation-shield/index.tsx`**: полноэкранный экран — hero-блок «сэкономлено на данный момент», прогноз по корзине, карточки «закупить впрок» с бейджем доступности, pull-to-refresh, пустое состояние.
- **Карточка для шеринга**: `InflationShieldShareCard.tsx` повторяет архитектуру шеринг-карточки Financial Wrapped (закадровый WebView рендерит HTML/canvas story-изображение, экспортируется в PNG через `expo-sharing`) с отдельным зелёным градиентом; на вебе и при любой ошибке — текстовый fallback через `Share.share`.

### API эндпоинты

`GET /insights/inflation-shield` — под `JwtAuthGuard + AccountContextGuard`. `SubscriptionTierGuard` не используется — доступно на бесплатном тарифе (тот же прецедент, что у Safe-to-Spend и Financial Wrapped).

## Реальная зарплата

«Поспевает ли моя прибавка за тем, что реально можно купить на мои деньги»: подтверждённая серия зарплаты пользователя (12 месяцев против предыдущих 12) против персональной инфляции из официальных данных Eurostat HICP для его страны и собственного индекса цен по чекам, взвешенной по его тратам в разделах COICOP. Детерминированно и бесплатно; только одностраничная PDF-справка — Pro. `OfficialInflationService` — единственный, кто пишет в `official_inflation_rates` (обновление 1-го и 15-го числа); `SalaryProfile` хранит подтверждённую серию зарплаты; `Category.coicopDivision` и `User.inflationCountry` — пользовательские переопределения. Эндпоинты: `GET /insights/real-salary`, `GET/PUT /insights/real-salary/profile`, `GET /insights/real-salary/categories`, `POST /insights/real-salary/brief` (см. [API.md](API.md#реальная-зарплата)). Подробности: `docs/wiki/features/real-salary.md`.

## Проверка цен по чеку

ABA-373. Проверка, выполняемая в момент сканирования чека, — сравнивает каждую позицию с собственной **медианной** ценой пользователя за этот же товар в этом же магазине и показывает позиции, которые стоят заметно дороже, — пока пользователь ещё стоит у кассы. Полностью детерминированная (без затрат на LLM), миграция базы данных не потребовалась — используется тот же корпус `expense_items.canonical_name`, который уже наполняет Персональный индекс инфляции.

### Принцип работы

Всё сравнение живёт в одном чистом, покрытом unit-тестами модуле: `modules/price-history/receipt-check.util.ts`, экспортирующем `checkReceiptPrices(input)`.

1. **Группировка**: `groupReceiptLines` схлопывает позиции чека по нормализованному имени товара во взвешенную по количеству среднюю цену за единицу, поэтому один товар даёт не более одной находки, даже если чек указывает его на нескольких строках.
2. **Базовая цена**: для каждой сгруппированной строки `PriceHistoryService.getProductTrendsFor(accountId, canonicalNames, merchantNormalized, since, currencyCode, excludeExpenseId?)` получает собственные предыдущие строки `ExpenseItem` этого аккаунта для этого же товара **у этого же продавца**, в той же валюте, в пределах окна `RECEIPT_CHECK_LOOKBACK_WEEKS` (по умолчанию 12 недель). Базовая цена — это **медиана** этих предыдущих цен за единицу; именно медиана, а не среднее, чтобы одна аномальная покупка не искажала сравнение.
3. **Порог**: позиция сообщается, только если она стоит как минимум на `RECEIPT_CHECK_MIN_RISE_PCT` (по умолчанию 15%) дороже базовой цены **и** абсолютная переплата превышает `RECEIPT_CHECK_MIN_AMOUNT` (по умолчанию 1.0, в валюте самого чека) — рост на 20% для товара за 10 центов не стоит показывать. Рост выше `RECEIPT_CHECK_MAX_RISE_PCT` (по умолчанию 100%) отбрасывается, а не сообщается: огромный скачок гораздо вероятнее означает другой товар (или неверно распознанную OCR-строку), чем реальное изменение цены, а его показ подорвал бы доверие ко всем остальным находкам.
4. **Уверенность**: товару нужно как минимум `RECEIPT_CHECK_MIN_POINTS` (по умолчанию 2) предыдущих покупок в этом магазине, прежде чем проверка вообще что-то о нём скажет. `confidence: 'low'`, когда база опирается ровно на минимальные 2 точки; `'high'` — от 3 и более. Мобильная карточка показывает предупреждение «на основе только двух предыдущих покупок» именно для находок с `'low'`.
5. **Строгость охвата**: сравнение всегда происходит **для того же товара, в том же магазине, в той же валюте** — `getProductTrendsFor` фильтрует и продавца, и валюту в JS ещё до того, как цена попадёт в расчёт медианы, а товар с историей в другой валюте, чем текущий чек, просто пропускается, а не конвертируется. Разные объёмы упаковки уже являются разными товарами, поскольку присвоенное OCR `canonicalName` сохраняет объём в строке (например, «Mleko Łaciate 3,2% 1L» против варианта 0,5 л) — отдельный фильтр по размеру упаковки не нужен.
6. **Ограничение вывода**: с одного чека возвращается не более `RECEIPT_CHECK_MAX_FINDINGS` (по умолчанию 5) находок, отсортированных по убыванию `overpaidAmount`.
7. **Строгость формулировок**: `ReceiptCheckFinding` (`packages/shared-types/src/dto/receipt-check.ts`) и любой его потребитель намеренно сформулированы как «это стоит дороже обычного — стоит проверить чек», а не как утверждение, что пользователя обманули или что скидку намеренно не применили, — чек не может доказать ни то, ни другое, а самая частая реальная причина — это молча не сработавшая акция. Итоговая сумма в ответе называется `overpaidAmount`/«найдено», а не «сэкономлено».
8. **Community-база (зарезервирована, не используется)**: движок принимает необязательный вход `community: CommunityBaseline[]` как запасной вариант на случай слишком скудной личной истории, но пока ни один вызывающий код его не передаёт — сегодня у каждой находки `source: 'personal'`. Это тот же принцип «отложено до валидации», что и у community-буста Inflation Shield и анти-Sybil-защиты Community Price Map.

### Две точки вызова

Один и тот же детерминированный движок вызывается ровно из двух мест — по двум разным причинам:

1. **В момент сканирования** — `OcrService.finalizeReceipt()` (единая точка, через которую проходят все четыре пути сканирования — камера/галерея/PDF в мобильном приложении и все три чат-бота — прежде чем вернуть `ReceiptExpense`) вызывает приватный метод `runPriceCheck(accountId, receipt)` и устанавливает `receipt.priceFindings`. Это происходит **до того, как расход вообще существует**, поэтому нет ещё никакого id расхода, из которого можно было бы построить ключ дедупликации или к которому можно было бы привязать находку, — результат возвращается прямо в ответе на скан и отображается немедленно, не касаясь базы данных.
2. **После создания** — `AnomalyService.detectPriceOvercharge(accountId, userId, expense)`, вызывается из `checkExpense()` наряду с другими детекторами аномалий, уже после того как расход (и его строки `ExpenseItem`) зафиксированы. Этот проход сохраняет одну строку ленты `price_overcharge` на чек (см. **Лента и сводка** ниже), поэтому находка переживает закрытие экрана сканирования и участвует в годовом итоге на вкладке Аналитика.

Оба места вызывают одну и ту же функцию `checkReceiptPrices()`, поэтому они принципиально не могут разойтись в том, что считать находкой, — разница только в том, что каждый из них делает с результатом (отрисовать или сохранить). **Проход после создания обязан исключить проверяемый чек из своей же базовой цены**: к моменту запуска `detectPriceOvercharge` сервис `ExpensesService.create` уже зафиксировал строки `ExpenseItem` нового расхода, поэтому без `excludeExpenseId: expense.id` в вызове `getProductTrendsFor` проверяемый чек засчитался бы как одна из своих же предыдущих покупок — завышая (а при единственной предыдущей покупке — попросту выдумывая) собственную базовую цену и молча расходясь с результатом, полученным в момент сканирования того же чека.

### Лента и сводка

- **Тип оповещения**: `price_overcharge` записывается через тот же метод `AnomalyService.createAlert()`, что и любой другой тип аномалии, но с `skipPush: true` — оно живёт только в ленте и никогда не отправляется как push, поскольку push, пришедший уже после того, как пользователь ушёл из магазина, бесполезен. `params` хранит `{ merchant, currencyCode, totalAmount, findings }`.
- **Гейт релиза**: `AnomalyService.receiptCheckAlertsEnabled()` читает `RECEIPT_CHECK_ALERTS_ENABLED` (по умолчанию выключен). Этот гейт закрывает **только запись**: пока он выключен, `detectPriceOvercharge` вычисляет находки, логирует их и завершается, не создавая строку оповещения; инлайн-карточка в момент сканирования и сводная строка бота этим гейтом не затронуты, поскольку ни та, ни другая через него не проходят. Гейт нужен потому, что UI ленты оповещений для `price_overcharge` появляется в мобильном релизе, который должен выкатиться первым, — включи запись раньше, и уже установленные приложения покажут карточку с заголовком в виде сырой строки типа `price_overcharge` и пустым телом.
- **Эндпоинт сводки**: `GET /alerts/price-check-summary` (`AnomalyController`, объявлен до маршрутов `:id` — то же правило порядка, что и у `bulk`/`read-all` в других местах этой кодовой базы) суммирует `overpaidAmount` по всем неотклонённым оповещениям `price_overcharge`, созданным с начала текущего календарного года по UTC, **в разрезе валюты** (никогда не смешивая — эта функция ничего не конвертирует). Приводит в действие строку «Найдено X сверх ваших обычных цен в этом году» на вкладке Аналитика, которая сама выбирает одну валюту для показа (`pickFoundTotal`: собственная валюта отображения пользователя, если в ней что-то нашлось, иначе — наибольший итог), но никогда не складывает суммы между валютами.

### Конфигурация

Все пороги настраиваются через переменные окружения через `resolveReceiptCheckConfig(env)`, значения по умолчанию — в `RECEIPT_CHECK_DEFAULTS`:

| Переменная окружения | По умолчанию | Значение |
|---|---|---|
| `RECEIPT_CHECK_LOOKBACK_WEEKS` | 12 | Насколько далеко назад берутся предыдущие покупки для базовой цены |
| `RECEIPT_CHECK_MIN_POINTS` | 2 | Минимум предыдущих покупок в этом магазине, прежде чем сообщается хоть одна находка |
| `RECEIPT_CHECK_MIN_RISE_PCT` | 15 | Минимальный % выше медианной базовой цены, чтобы считаться находкой |
| `RECEIPT_CHECK_MAX_RISE_PCT` | 100 | Рост выше этого значения отбрасывается как «вероятно, другой товар», а не сообщается |
| `RECEIPT_CHECK_MIN_AMOUNT` | 1.0 | Минимальная абсолютная переплата (в валюте самого чека), чтобы её вообще сообщать |
| `RECEIPT_CHECK_MAX_FINDINGS` | 5 | Ограничение числа находок с одного чека |
| `RECEIPT_CHECK_ALERTS_ENABLED` | выключен | Гейт релиза — см. **Лента и сводка** выше; отрицательное или некорректное значение переопределения всегда обнуляется, а не инвертируется |

### Интеграция с мобильным приложением и ботами

- **Экран подтверждения скана**: `PriceFindingsCard.tsx` рендерит свёрнутую карточку («N позиций дороже обычного · примерно на X больше»), которая разворачивается в строки по каждому товару (обычная цена, уплаченная цена, разница и предупреждение о низкой уверенности, где уместно). Это чисто информационная карточка — она никогда не блокирует сохранение чека и никогда не меняет ни одну сумму.
- **Чат-боты** (Telegram, WhatsApp, Slack): `photo.handler.ts` каждого бота вызывает общий хелпер `buildPriceCheckLine(receipt, lang)`, который добавляет одну дополнительную строку к сообщению-подтверждению чека, если `receipt.priceFindings` не пуст, сформулированную так же честно, как и мобильная карточка, локализованную через собственный `helpers/i18n.ts` каждого бота (ключ `priceCheckSummary`, 9 языков).
- **Лента оповещений**: `app/alerts/index.tsx` рендерит оповещения `price_overcharge` с заголовком/телом из `alerts.priceCheckTitle`/`alerts.priceCheckBody` — целиком зависит от `RECEIPT_CHECK_ALERTS_ENABLED`, поскольку таких строк оповещений просто не существует, пока гейт выключен.
- **Вкладка Аналитика**: `InflationIndexSection.tsx` вызывает `GET /alerts/price-check-summary` и показывает годовой итог «найдено» через `pickFoundTotal`, только когда хотя бы одна валюта имеет положительный итог.

### API эндпоинты

`GET /alerts/price-check-summary` — под `JwtAuthGuard + AccountContextGuard`, без `ViewerBlockGuard` (чтение сводки ничего не изменяет). См. [API.md](./API.md#сводка-проверки-цен).

## Умный список покупок

Модуль `shopping-list` (ABA-330) предоставляет общие offline-first списки покупок и Pro-функцию сравнения стоимости корзины, построенные на корпусе истории цен по чекам.

### Offline-first синхронизация

В отличие от большинства сущностей, списки покупок **не** используют общий механизм `/sync/push|pull`. Мобильное приложение держит собственную зеркальную копию в SQLite (`shopping_lists` / `shopping_list_items`, каждая строка со своим `sync_status`) и сверяется напрямую через REST CRUD эндпоинты:

1. Загрузить локальные строки → мгновенно отрисовать экран.
2. Отправить ожидающие строки через `POST/PATCH/DELETE /shopping-list…` (сначала create, затем update, чтобы offline-переименование/архивация не откатывались).
3. Забрать полное состояние сервера через `GET /shopping-list`, слить upsert-ом и удалить отсутствующие (tombstone-by-absence).

`id` локальной строки навсегда равен её `clientId` (она никогда не перенимает серверный PK), а синхронизированной строка помечается только по подтверждению сервера. Серверный CRUD разрешает каждый список/позицию по `OR: [{ id }, { clientId }]`, а прямые POST-создания идемпотентны по `clientId`, поэтому повторное или дублированное создание возвращает существующую строку, а не создаёт дубликат. `getLists` также возвращает архивированные списки, поэтому архивацию с другого устройства никогда не путают с удалением.

### Чистые калькуляторы

Три чистые, покрытые unit-тестами функции обеспечивают всю логику (без затрат на AI):

- **`computeBasket`** (`price-history/basket-calculator.ts`) — оценивает стоимость корзины по каждому магазину, беря последнюю цену за единицу товара, выставляет бейдж «самый дешёвый» с учётом покрытия (полное покрытие, иначе лучший магазин с покрытием ≥80%), помечает устаревшие цены и (при переданной точке) добавляет `distanceKm` / `nearby` по каждому магазину через формулу гаверсинусов. Обслуживает Pro-эндпоинт `POST /price-history/basket`.
- **`predictRestock`** (`shopping-list/restock-predictor.ts`) — медианный интервал между покупками канонического товара (≥3 точек) → бесплатный `GET /shopping-list/suggestions`.
- **`detectDeals`** (`shopping-list/deal-detector.ts`) — недавняя цена за единицу товара в магазине на ≥15% ниже 90-дневного среднего в окне 14 дней → бесплатный `GET /shopping-list/deals`.

Ежедневный cron (`shopping-reminder.cron.ts`, `0 10 * * *`) отправляет push с самым срочным напоминанием о покупке (`shopping_reminder`) и с наибольшим падением цены (`shopping_deal`) по каждому аккаунту, каждый с учётом своей настройки (`notifyShoppingReminders` / `notifyShoppingDeals`).

### Таблицы базы данных

- `shopping_lists` / `shopping_list_items` — `@@unique([accountId, clientId])`, мягкое удаление + `sync_version`, каскадные FK (миграция `20260707173751_add_shopping_lists`)

### API эндпоинты

`GET/POST /shopping-list`, `PATCH/DELETE /shopping-list/:id`, `POST /shopping-list/:id/items`, `PATCH/DELETE /shopping-list/items/:itemId`, `POST /shopping-list/:id/clear-checked`, `GET /shopping-list/suggestions`, `GET /shopping-list/deals` — все под `JwtAuthGuard + AccountContextGuard`. Запись позиций коллаборативна (**не** защищена `ViewerBlockGuard`); только `DELETE /shopping-list/:id` требует роль editor или owner. Сравнение корзины `POST /price-history/basket` дополнительно защищено `SubscriptionTierGuard` + `@RequireTier('pro')`.

## Разделение чека

Модуль `receipt-split` позволяет плательщику общего счёта разделить его между людьми, у которых нет приложения, через публичную токенизированную гостевую ссылку — без аккаунта, без JWT, без `X-Account-Id`.

### Как это работает

1. Плательщик назначает позиции отсканированного чека именованным участникам либо делит весь счёт поровну, если позиций нет, через `POST /expenses/:id/receipt-split`. Математика разделения (чистые `resolveItemSplit`/`resolveEqualSplit` из `split-calculator.ts`) работает в целых центах и всегда оставляет остаток округления плательщику.
2. Эта запись создаёт одну строку `receipt_split_participants` **и** один расход `isDebt: true, isSplitReceivable: true` на каждого участника — дебиторскую задолженность — рядом с исходным расходом-чеком (реальным оттоком денег), всё в одной транзакции.
3. Каждый участник получает свой 128-битный случайный токен и публичный URL: `GUEST_LINK_BASE + /s/<token>?lang=<user.language плательщика>`. `GUEST_LINK_BASE` — это `APP_PUBLIC_URL`, если задан, иначе `https://api.ai-budget.pl` (который уже обслуживает этот маршрут) — красивая форма на apex-домене требует nginx-блока `location /s/`, который не поставляется вместе с кодом (см. `docs/ops/receipt-split-rollout.md`).
4. Гость открывает `GET /s/:token` и видит только своё имя, сумму, назначенные позиции, имя плательщика и платёжную ссылку/инструкции — никогда данные другого участника, изображение чека или какой-либо идентификатор аккаунта. Неизвестный, истёкший и отменённый токен дают идентичные по байтам ответы.
5. `POST /s/:token/paid` гостя переводит его статус в `claimed` и отправляет push `split_payment_claimed` плательщику. Плательщик просматривает список статусов по каждому участнику (`sent → opened → claimed → settled`) и вызывает `PATCH /expenses/:id/receipt-split/:participantId/confirm`, который проводит долг ровно тем же путём `DebtsService.recordRepayment`, что и обычный ручной возврат, под атомарным захватом `settledAt IS NULL`.

### Корректность учёта

Разделение счёта на 200 между тремя гостями создаёт расход-чек на 200 **плюс** три расхода `isSplitReceivable` по 50. Учёт обоих дал бы 350 расходов за один ужин. `common/utils/expense-filters.ts` экспортирует `EXCLUDE_SPLIT_RECEIVABLE = { isSplitReceivable: false }` — единый общий предикат, подмешиваемый в каждый пользовательский итог в `analytics.service.ts`, `budget-alert.service.ts`, `safe-to-spend.service.ts` и `wallet.service.ts`. Фильтр намеренно построен на `isSplitReceivable`, никогда на `isDebt` — для обычного денежного займа сама строка долга И ЕСТЬ отток денег, поэтому фильтрация по `isDebt` незаметно исказила бы цифры у каждого пользователя, который уже отслеживает долги. Мобильное приложение зеркалит это через `filterConsumption()` (`apps/mobile/src/utils/consumption.ts`), которую используют семь клиентских поверхностей (`NetProfitWidget`, `useFilteredTransactions`, `useSafeToSpend`, `useScenarioProjection`, `useCalendarData`, `widgetData`, `budgetStore`).

### Таблицы базы данных

- `receipt_split_participants` — `id`, `accountId`, `expenseId` (FK `onDelete: Cascade`, который срабатывает только при настоящем жёстком удалении — приложение мягко удаляет расходы, поэтому `ExpensesService.remove` явно делает недействительным разделение удалённого расхода), `seq`, `name`, `token` (`@unique`), `amount`, `currencyCode`, `itemIds` (`Json?`), `debtExpenseId`, `openedAt`/`claimedAt`/`settledAt`/`cancelledAt`/`expiresAt` (миграции `20260726120000_add_receipt_split`, `20260726130000_add_receipt_split_cancelled_at`).
- Частичный уникальный индекс `receipt_split_live_slot` на `(expense_id, seq) WHERE cancelled_at IS NULL` (миграция `20260727120000_add_receipt_split_participant_seq`) — обеспечивает не более одного **живого** разделения на расход: параллельное двойное создание сталкивается на нём (перехватывается вне `$transaction`), а повторное разделение после отмены свободно переиспользует `seq 0`, поскольку отменённые строки выпали из индекса.
- `expenses.is_split_receivable` (`Boolean @default(false)`) — помечает расход-дебиторку участника, чтобы его можно было исключить из итогов (см. «Корректность учёта» выше).
- `users.payment_method` / `users.payment_handle` (`SettleMethod?` / `String?`) — добавлены в той же первой миграции; платёжная ссылка гостевой страницы сначала разрешается через платёжные данные плательщика на уровне пользователя, откатываясь к его платёжным данным уровня `AccountMember` из trip wallet, если что-то из этого не задано на уровне пользователя.

### API эндпоинты

`POST/GET/PATCH/DELETE /expenses/:id/receipt-split*` — все под `JwtAuthGuard + AccountContextGuard` (на уровне класса) плюс `ViewerBlockGuard` + `TripArchivedGuard` (на маршруте), включая `GET`. `GET /s/:token` и `POST /s/:token/paid` — единственная неаутентифицированная поверхность в приложении: оба исключены из префикса `/api/v1` в `main.ts`, с ограничением частоты 20/60с и 10/60с по IP соответственно. См. [API.md](./API.md#разделение-чека).

## Геолокация расходов и карта

У расхода может быть локация (`{ lat, lng, name? }`), и любой отфильтрованный набор расходов можно показать на карте. Добавлено в ABA-310 (функция) с ABA-311 (структурированное геокодирование).

### Как это работает

1. **Источники координат** (приоритет: ручная точка > адрес с чека > GPS устройства):
   - **Адрес с чека** — при `POST /ai/scan-receipt` `OcrService` извлекает структурированный адрес магазина (`merchantStreet`/`merchantCity`/`merchantPostalCode`/`merchantCountry`, намеренно игнорируя юридический адрес продавца), а `GeocodingService` его геокодирует. Разрешение устройства не требуется.
   - **GPS устройства** — только по согласию (по умолчанию выключено; переключатель в Настройки → Данные и отчёты). Прикрепляется в момент создания к расходам, добавленным вручную, голосом или через захват банковских уведомлений. Требует разрешение на геолокацию.
   - **Ручная точка** — пользователь ставит/двигает точку на экране локации расхода; отправка `location: null` очищает её.
2. **Геокодирование** (`modules/ai/services/geocoding.service.ts`): использует **структурированный** эндпоинт OpenStreetMap/Nominatim (отдельные параметры `street`/`city`/`postalcode`/`country` — намного надёжнее свободного текста для польских чеков, где рядом с адресом магазина печатается юридический адрес продавца), убирает префикс типа улицы (`ul.`, `al.`, кириллические `вул.`/`ул.`…), который структурированный параметр `street` не принимает, и откатывается к центроиду города/индекса, если точное здание не найдено. Результаты, включая «не найдено» (негативные), кэшируются в `geocode_cache`; идентифицирующий User-Agent, интервал между запросами ≥1.1 с, таймаут 5 с, fail-silent (сбой поиска никогда не блокирует сканирование чека).
3. **Отрисовка карты** — только на клиенте, без гео-запросов на сервере. `ExpenseMapView` рисует тайлы OpenStreetMap и кластеризованные точки внутри WebView (нативно) / iframe (веб) на встроенном бандле Leaflet — без нативного модуля карты и без API-ключа. Точки строятся из локального списка расходов.

### Таблицы БД

- `expenses.location_lat` / `location_lng` (`Decimal`) + `location_name` (`TEXT`) — колонки локации в существующей таблице `expenses` (`lat`/`lng` существовали неиспользуемыми с раннего этапа схемы; `location_name` добавлена миграцией `20260703161013_add_expense_location_name_and_geocode_cache`). `location_lat`/`location_lng` входят в набор полей E2EE **tier-2**, `location_name` — в **tier-1**.
- `geocode_cache` — глобальный (не привязанный к аккаунту) кэш «адрес → координаты»: `id`, `queryNormalized` (`@unique`), `lat`/`lng` (`Decimal?`, NULL = негативная запись «не найдено»), `displayName`, `createdAt` (та же миграция).

### Мобильная интеграция

- **`locationCapture.ts`** + **`locationSettingsStore.ts`** (MMKV, по умолчанию выключено): опциональный захват GPS (`expo-location`), таймаут 4 с, никогда не блокирует сохранение.
- **`ExpenseMapView`** (`src/components/map/`): карта Leaflet в WebView/iframe. HTML — закоммиченный самодостаточный ассет, сгенерированный `scripts/build-map-html.js` (`npm run generate:map-html`), с Leaflet, markercluster и иконками маркеров, встроенными как base64 data-URI — `mapHtml.generated.ts` руками не редактировать.
- **Точки входа**: переключатель Список/Карта на вкладке «Расходы» (наследует фильтры по периоду/категории/продавцу), мини-карта и редактор точки на экране расхода, вход «Карта поездки» на счетах-поездках.

### API-эндпоинты

Новых REST-эндпоинтов нет — карта рисуется целиком на клиенте из данных расходов. Локация проходит через существующие эндпоинты создания/обновления/списка расходов (поле запроса `location`; поля ответа `locationLat`/`locationLng`/`locationName`) и поле ответа `location` в `POST /ai/scan-receipt`.

## Учёт мерчантов (продавцов)

`Expense.merchant` — это свободное текстовое поле (Prisma `merchant String?` + `@@index([accountId, merchant])`; в мобильном SQLite `merchant TEXT`). У доходов поля мерчанта нет.

- **Авто-заполнение**: заполняется из OCR чеков (мобильное + photo-обработчики Telegram/WhatsApp) и при commit импорта из банка/Wise; редактируется вручную через общий компонент `MerchantInput` (свободный текст + автодополнение из `getDistinctMerchants()`)
- **Шифрование**: шифруется на клиенте **как `description`** — поле входит в `ENCRYPTION_FIELDS.expense.tier1`, поэтому пути записи прогоняют его через `maybeEncrypt`, а слияние при загрузке читает `decrypted.merchant`
- **Управление**: экран Настройки → **Мерчанты** перечисляет уникальных мерчантов с количеством и поддерживает переименование / объединение / удаление (`renameMerchant(from, to|null)` → обновление в памяти + один SQL `UPDATE` `bulkRenameMerchant` в рамках аккаунта → ре-синхронизация с повторным шифрованием для E2EE)
- **Сверка при захвате**: OCR и голос предзаполняют мерчанта через `resolveExistingMerchant()` (точное совпадение без учёта регистра привязывает к каноническому значению)
- **Фильтрация только на клиенте** (без параметра API `?merchant=`): `ExpenseFilters.merchants: string[]` — мультивыбор; поле поиска на вкладке расходов также сопоставляет подстроку мерчанта

## Система подписок

Приложение использует трёхуровневую систему подписок для управления доступом к AI-функциям:

- **Три уровня**: free, pro, business
- **Отслеживание AI-использования**: Каждый AI-запрос учитывается с единицами стоимости (дробными)
- **Множитель стоимости модели**: Применяется `AiUsageGuard` перед записью использования — fast=0.75×, balanced=1.0×, quality=1.5×
- **Пробные периоды**: лимиты пробного периода — free: 50, pro: 300, business: безлимит (`TRIAL_REQUEST_LIMITS` в `subscriptions.service.ts`)
- **Активные лимиты**: free: 50 запросов, pro: 300 запросов, business: безлимит
- **Гарды**:
  - `SubscriptionTierGuard` — проверяет, что уровень подписки пользователя соответствует требуемому
  - `AiUsageGuard` — проверяет, что пользователь не превысил лимит AI-запросов; применяет множитель стоимости модели
- **Функции уровня Pro** (`@RequireTier('pro')`, business проходит по рангу): AI-графики инсайтов, история расходов (Spending Story), Fat Finder, PDF-справка реальной зарплаты, сравнение корзины и цены сообщества. Всё остальное — в том числе safe-to-spend, Wrapped, Inflation Shield, сама реальная зарплата и генерация отчётов — бесплатно. Ответ `403` с `code: 'TIER_REQUIRED'` открывает общий paywall приложения. Цены: `docs/wiki/features/subscription-pricing.md`

## Виджеты дашборда (внутри приложения)

Главный экран (`app/(tabs)/index.tsx`) отображает два виджета финансового обзора из `src/components/widgets/`:

### Виджет «Чистая прибыль» (`NetProfitWidget`)
- **Данные**: Параллельные запросы `GET /analytics/summary` за каждый из последних 6 месяцев через `Promise.all`
- **Сторы**: `useAccountStore` (контекст аккаунта), `useAuthStore` (базовая валюта)
- **График**: `InteractiveLineChart` с цветом линии зелёный (положительная) или красный (отрицательная)
- **Обновление**: Принимает `refreshKey: number`; инкрементируется при pull-to-refresh для повторного запроса
- **Формула**: `netSavings = totalIncome - totalExpenses` — вычисляется на сервере в `analytics.service.ts`

### Виджет «Чистый капитал» (`NetCapitalWidget`)
- **Данные**: Читает `walletStore.walletSummary` (уже загружен) — дополнительных API-запросов нет
- **Вычисление**: `totalNetCapital = Σ convertAmount(s.currentBalance, s.currencyCode, baseCurrency, rates)` с помощью `convertAmount()` из `exchangeRateStore`
- **Отображение**: Общая сумма в базовой валюте + разбивка по каждой валюте
- **Пустое состояние**: Показывается, когда `walletSummary.length === 0` (балансы кошелька ещё не настроены)

### Виджет «Календарь» (`CalendarWidget`)
- **Хук**: Использует общий хук `useCalendarData()` из `src/hooks/useCalendarData.ts`
- **Данные**: Читает `expenseStore`, `incomeStore`, `categoryStore`, `exchangeRateStore` — без API-запросов, всё локально
- **Отображение**: Месячная сетка календаря с цветными точками (зелёная = доход, красная = расход), навигация по месяцам, сводка доходов/расходов/чистой прибыли
- **Навигация**: При нажатии на виджет открывается полноэкранная страница `app/calendar/index.tsx` с тремя вкладками:
  - **Категории** — разбивка доходов/расходов по категориям с иконками, процентами, суммами
  - **Кошельки** — балансы кошельков из `walletStore.walletSummary` с процентом от общей суммы
  - **Транзакции** — объединённый список расходов/доходов, фильтруемый нажатием на конкретный день
- **Мультивалютность**: Все суммы конвертируются через `convertAmount()` из `exchangeRateStore`
- **Начало недели**: Понедельник (соответствует соглашению `getStartOfWeek()` в shared-utils)

## Виджеты домашнего экрана

Приложение поддерживает Android-виджеты для быстрого доступа к финансовой информации:

- **Технология**: `react-native-android-widget` для нативного рендеринга виджетов Android
- **4 виджета**:
  - **Маленький** (110×40 dp, `BudgetWidgetSmall`): итог расходов за сегодня с дельтой к вчера
  - **Средний** (250×110 dp, `BudgetWidgetMedium`): недельный график расходов + итог дня
  - **Большой** (250×180 dp, `BudgetWidgetLarge`): прогресс бюджетов + топ категорий расходов
  - **Быстрое добавление** (250×60 dp, `QuickActionWidget`): три кнопки deep link — 🎤 Голос, 📷 Скан, ✏️ Добавить
- **Мост данных**: `widgetData.ts` сериализует данные из ответов API и локального SQLite в формат для виджетов
- **Фоновое обновление**: `expo-background-fetch` обновляет виджеты с данными каждые 30 минут; «Быстрое добавление» статично (`updatePeriodMillis: 0`)
- **Deep links**: «Быстрое добавление» использует `clickAction="OPEN_URI"` со схемой `budget:///` для прямого открытия экранов
- **Регистрация**: Обработчик задач виджета регистрируется в `index.js`
- **Документация для разработчиков**: см. [`docs/ru/WIDGETS.md`](./WIDGETS.md)

## Геймификация

Система геймификации мотивирует пользователей регулярно вести финансы через достижения, серии и прогрессию XP.

### Компоненты

- **Определения достижений**: 14 статических достижений, определённых в коде (не в БД), по категориям: milestone, budget, streak, savings
- **Система XP**: 100 XP за уровень, XP за достижения от 10 (обычное) до 500 (легендарное)
- **Ежедневная серия**: Отслеживает последовательные дни активности по часовому поясу пользователя
- **Уровни редкости**: common, rare, epic, legendary — с различным визуальным оформлением

### Архитектура

- **Вычисления на сервере**: Достижения проверяются на API через Prisma-запросы, затем синхронизируются в мобильный SQLite-кеш
- **Fire-and-forget триггеры**: `GamificationService.checkAchievements()` вызывается после создания расходов/доходов/бюджетов, обёрнут в try/catch чтобы не блокировать основные операции
- **Интеграция модулей**: `GamificationModule` импортируется в `ExpensesModule`, `IncomesModule` и `BudgetsModule`

### Мобильные компоненты

| Компонент | Назначение |
|-----------|------------|
| `AchievementBadge` | Отображение значка с цветами редкости и прогресс-баром |
| `StreakWidget` | Счётчик серии с эмодзи огня и рекордом |
| `LevelProgress` | Прогресс-бар XP с индикатором уровня |
| `NewBadgeModal` | Модальное окно празднования при разблокировке достижения |

### Таблицы базы данных

- `UserAchievement` — отслеживает прогресс и завершение достижений пользователя (уникальный по `[userId, accountId, achievementId]`)
- `UserStreak` — отслеживает серию ежедневного отслеживания (уникальный по `[userId, accountId, streakType]`)

## Инвестиционный портфель

Отслеживание инвестиционного портфеля позволяет пользователям мониторить акции, ETF, криптовалюты, облигации и товары с данными рынка в реальном времени.

### Технологии

- **Данные о ценах**: Twelve Data API для актуальных и исторических цен
- **Тип аккаунта**: Требуется аккаунт типа `investment`
- **Поддержка активов**: Акции, ETF, криптовалюты, облигации, товары

### Архитектура

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ Мобильный клиент│────►│  NestJS бэкенд  │────►│  Twelve Data    │
│  (Аналитика)    │     │  (investments/) │     │  API            │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                               │
                               ▼
                        ┌─────────────────┐
                        │   PostgreSQL    │
                        │  (Кэш цен)      │
                        └─────────────────┘
```

### Структура модуля

```
src/modules/investments/
├── investments.module.ts
├── investments.controller.ts
├── investments.service.ts
├── investment-insights.service.ts  # Генерация AI-инсайтов портфеля через GPT-4
├── twelve-data.service.ts          # Интеграция с внешним API
└── dto/
    └── index.ts                    # CreateHolding, CreateTransaction, Analytics DTO
```

### Модель данных

```prisma
model Asset {
  id             String    @id @default(uuid())
  symbol         String    @unique
  name           String
  type           AssetType // stock, crypto, etf, bond, commodity
  exchange       String?
  currentPrice   Decimal?  @db.Decimal(18, 8)
  priceCurrency  String    @default("USD")
  logoUrl        String?
  lastPriceUpdate DateTime?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt

  holdings      PortfolioHolding[]
  priceHistory  AssetPriceHistory[]
}

model PortfolioHolding {
  id              String    @id @default(uuid())
  localId         String
  accountId       String
  userId          String
  assetId         String
  quantity        Decimal   @db.Decimal(18, 8)
  averageCostBasis Decimal  @db.Decimal(18, 8)
  totalInvested   Decimal   @db.Decimal(18, 2)
  notes           String?
  isDeleted       Boolean   @default(false)
  syncStatus      String    @default("pending")
  syncVersion     Int       @default(0)
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  account      Account
  user         User
  asset        Asset
  transactions InvestmentTransaction[]

  @@unique([accountId, localId])
}

model InvestmentTransaction {
  id           String   @id @default(uuid())
  localId      String
  holdingId    String
  accountId    String
  userId       String
  type         String   // buy (покупка), sell (продажа)
  quantity     Decimal  @db.Decimal(18, 8)
  pricePerUnit Decimal  @db.Decimal(18, 8)
  totalAmount  Decimal  @db.Decimal(18, 2)
  fee          Decimal  @default(0) @db.Decimal(18, 2)
  date         DateTime @db.Date
  notes        String?
  isDeleted    Boolean  @default(false)
  syncStatus   String   @default("pending")
  syncVersion  Int      @default(0)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  holding PortfolioHolding
  account Account
  user    User

  @@unique([accountId, localId])
}

model AssetPriceHistory {
  id         String   @id @default(uuid())
  assetId    String
  date       DateTime @db.Date
  openPrice  Decimal  @db.Decimal(18, 8)
  closePrice Decimal  @db.Decimal(18, 8)
  highPrice  Decimal  @db.Decimal(18, 8)
  lowPrice   Decimal  @db.Decimal(18, 8)
  volume     BigInt?
  createdAt  DateTime @default(now())

  asset Asset

  @@unique([assetId, date])
}
```

### Расчёты аналитики

| Метрика | Формула |
|---------|---------|
| Доходность портфеля % | `((Конечная стоимость - Начальная стоимость) / Начальная стоимость) × 100` |
| Прибыль/убыток | `Текущая стоимость - Сумма инвестиций` |
| Прибыль/убыток % | `(П/У / Сумма инвестиций) × 100` |
| Доля в портфеле % | `(Стоимость позиции / Общая стоимость портфеля) × 100` |
| Доходность бенчмарка | API возвращает нормализованные значения (первое = 0, последующие = накопленный %) |

### Стратегия обновления цен

1. **Автоматическое**: Цены обновляются каждые 15 минут для активных портфелей
2. **Ручное**: Пользователи могут запустить немедленное обновление через `POST /investments/refresh-prices`
3. **Кэширование**: Исторические цены хранятся в таблице `AssetPriceHistory` для минимизации API-запросов
4. **Резервный вариант**: При недоступности текущей цены используется последняя известная

### Мобильные экраны

```
app/investment/
├── index.tsx           # Обзор портфеля (список позиций, сводка)
├── analytics.tsx       # Графики производительности, сравнение с бенчмарком
├── holding/
│   ├── [id].tsx        # Детали позиции с транзакциями
│   └── new.tsx         # Добавление позиции (поиск актива)
└── transaction/
    └── new.tsx         # Добавление покупки/продажи
```

### Мобильное хранилище

```typescript
// useInvestmentStore
{
  holdings: PortfolioHolding[],
  summary: PortfolioSummary | null,
  analytics: PortfolioPerformance | null,
  aiInsights: AIInsightChart[],
  insightsLoading: boolean,

  loadHoldings: () => Promise<void>,
  loadSummary: () => Promise<void>,
  loadAnalytics: (period, benchmark?) => Promise<void>,
  createHolding: (dto) => Promise<void>,
  createTransaction: (dto) => Promise<void>,
  refreshPrices: () => Promise<void>,
  loadInvestmentInsights: (language?) => Promise<void>,
  dismissInsight: (id: string) => void,
}
```

### AI-инсайты портфеля

Модуль инвестиций включает AI-инсайты на базе GPT-4, которые анализируют портфель и предоставляют рекомендации.

**Типы инсайтов:**

| Тип | Описание | Пороги серьёзности |
|-----|----------|-------------------|
| `concentration_risk` | Один актив доминирует в портфеле | Критический: >40%, Предупреждение: >25% |
| `sector_imbalance` | Перевес в одном типе активов | Критический: >70%, Предупреждение: >50% |
| `underperformer` | Актив значительно отстаёт от бенчмарка | Критический: <-30%, Предупреждение: <-15% |
| `overperformer` | Актив значительно обгоняет бенчмарк | Инфо: >+20% (возможность ребалансировки) |
| `benchmark_deviation` | Портфель отклоняется от бенчмарка | Критический: >25%, Предупреждение: >15% |
| `diversification_gap` | Отсутствуют типы активов | Критический: <2 типов, Предупреждение: <3 типов |
| `cost_basis_alert` | Налогово-значимые нереализованные прибыли/убытки | Критический: >50% или <-30% |
| `fee_impact` | Комиссии съедают доходность | Критический: >5%, Предупреждение: >2% |

**Архитектура:**
- **Кэширование**: Инсайты кэшируются на 24 часа для каждого аккаунта
- **Подписка**: Требуется уровень Pro+ (2.5 AI-кредитов за запрос)
- **Локализация**: Поддерживает все 9 языков приложения
- **Графики**: Каждый инсайт включает соответствующую визуализацию (donut, bar, line)

## Связь с разработчиком (чат поддержки)

Одна переписка на пользователя между приложением и разработчиком (ABA-856, ABA-857, ABA-858). Пользователь пишет на любом языке; разработчик читает и отвечает на своём (`SUPPORT_DEVELOPER_LANGUAGE`, по умолчанию `ru`) — в админ-панели или ответом на карточку в **отдельном** Telegram-боте поддержки. Каждая сторона видит текст другой в переводе, оригинал открывается одним нажатием. Устройство и инварианты: `docs/wiki/features/contact-developer.md`; ранбук бота: `docs/ops/support-bot.md`.

### Поток сообщений

```
Приложение (Настройки → Написать разработчику или карточка на экране «Помощь»)
  │ POST /support/messages { body, context }
  ▼
SupportService ── сохраняет SupportMessage (author=user, bodyLang, translatedBody)
  │                └─ лимит: 10 сообщений за 24 ч на пользователя (окно в Redis, при сбое пропускает)
  ├─► admin:support-unread (Socket.io) → страница /support в админ-панели
  └─► SupportForwarder (= SupportTelegramService, опциональная инъекция)
         └─ карточка в SUPPORT_TELEGRAM_CHAT_ID; её message_id → SupportMessage.telegramMessageId

Ответ разработчика
  ├─ админка: POST /admin/support/threads/:id/reply
  └─ Telegram: «Ответить» на карточку → POST /support-telegram/webhook
         └─ переписка определяется ТОЛЬКО по reply_to_message.message_id
  ▼
SupportAdminService.reply ── переводит на язык пользователя, сохраняет, отправляет пуш
  └─ письмо, если ответ не прочитан (см. ниже)
```

### Компоненты

| Часть | Где |
|---|---|
| Пользовательские маршруты (только `JwtAuthGuard`) | `apps/api/src/modules/support/support.controller.ts` |
| Админские маршруты (`JwtAuthGuard` + `AdminGuard`) | `support-admin.controller.ts`, `support-admin.service.ts` |
| Вебхук Telegram (вне `/api/v1`) | `support-telegram.controller.ts`, `support-telegram.service.ts` |
| Перевод | `support-translation.service.ts` — учитывается как `support_translation` через `logUsageWithoutLimit` и поэтому не расходует AI-лимит пользователя |
| Письма о непрочитанных ответах | `support-email.service.ts`, `support-email.cron.ts` (раз в час, в :15) |
| Отписка | `modules/mail/mail-unsubscribe.controller.ts` — `GET`/`POST /mail/unsubscribe/support` |
| Страница админки | `apps/admin/src/app/support/page.tsx` |
| Экран приложения | `apps/mobile/app/support.tsx`, `src/components/support/` (телефон + десктоп-веб), `src/features/support/` (`useSupportThread`, `collectSupportContext`, `supportPolling`, `openSupport`) |

### Таблицы базы данных

- `support_threads` (`SupportThread`) — одна на пользователя (уникальный `userId`, удаляется каскадно вместе с `User`): `status` (`open`/`closed`), `muted`, `autoTranslate`, счётчики непрочитанного для обеих сторон, `firstUnreadReplyAt`, `lastEmailedAt`, `emailEnabled`
- `support_messages` (`SupportMessage`) — `author`, `body` (оригинал, никогда не перезаписывается), `bodyLang`, `translatedBody`, `context` (JSON), уникальный `telegramMessageId`, `readAt`

### Ключевые правила

- **Переписка привязана к пользователю, а не к аккаунту**: `AccountContextGuard` не используется, каждый запрос фильтрует по `userId`. Приложение отправляет запросы с `skipAccountScope`, чтобы устаревший `X-Account-Id` не мешал написать разработчику.
- **Строгий DTO контекста**: `context` принимает только `appVersion`, `buildSha`, `platform`, `osVersion`, `locale`, `tier`, `accountType`, `fromRoute` — лишний ключ даёт 400.
- **Адресата ответа в Telegram не угадываем**: запасного варианта «последняя активная переписка» нет; на сообщение, которое не является ответом на карточку, бот подсказывает «ответьте на карточку». Слушается только `SUPPORT_TELEGRAM_CHAT_ID`.
- **Вебхук**: секрет сверяется через `timingSafeEqual` (если не задан — случайный секрет на процесс), сначала отдаётся 200, обновления дедуплицируются по `update_id` (`support-tg:update:<id>`, 24 ч). Путь обязан оставаться в `global-prefix-exclusions.ts` и `SMALL_BODY_PATHS`.
- **Теневой мьют**: в заглушённой переписке сообщения сохраняются, но никуда не пересылаются и не увеличивают счётчики; пользователь получает тот же ответ, что и без мьюта.
- **Деактивация** физически удаляет переписку; на ответ неактивному пользователю разработчик получает уведомление «пользователь неактивен».
- **Отдельный бот**: бот поддержки никогда не использует `OPS_TELEGRAM_*` и бота-ассистента.

### Письма о непрочитанных ответах

Непрочитанный ответ не должен потеряться: у веб-пользователя нет push-токена, а пуш можно смахнуть.

- Когда `userUnreadCount` переходит из 0 в 1, ставится `firstUnreadReplyAt`. Пользователю **без** push-токена письмо уходит сразу после коммита транзакции ответа (fire-and-forget).
- Пользователю **с** пушами письмо отправляет `SupportEmailCron` (`paginateById`), если ответ не прочитан 12 часов.
- Одно письмо на пачку непрочитанного: отправка закрепляется условным `updateMany` по `lastEmailedAt: null` **до** отправки (при ошибке отметка снимается) и сбрасывается, только когда пользователь прочитал переписку.
- Условия: непрочитанных больше нуля, `lastEmailedAt` пуст, `emailEnabled`, переписка не в мьюте, пользователь активен и у него есть e-mail.
- Отписка действует только на письма поддержки: HMAC от `unsubscribe:support:<userId>` выставляет лишь `SupportThread.emailEnabled = false`; токены онбординговых писем здесь не принимаются, и наоборот.

### Особенности веба

Лента сообщений помечена `translate="no"` / `notranslate`, у каждого пузыря есть `lang`: экран переводит сам, а переводчик страниц Chrome оборачивал текстовые узлы React в `<font>`, и 20-секундный опрос ответов падал с `removeChild` (ABA-858).

## Публичный API, сервер OAuth и MCP-коннектор

Версионируемый публичный REST API (`/public/v1`), через который другие продукты работают от имени пользователя, собственный сервер авторизации OAuth 2.0 перед ним (ABA-707, ABA-709, ABA-713) и MCP-эндпоинт только для чтения (`/mcp`), через который AI-ассистенты (Claude, ChatGPT) читают те же данные через тот же сервер (ABA-750). Зарегистрировать приложение может любой пользователь; доступ к API бесплатный, но тариф самого пользователя продолжает действовать. Всё закрыто флагом `PUBLIC_API_ENABLED`, MCP-часть — дополнительно `MCP_ENABLED` (оба должны быть в точности `true`). Устройство и инварианты: `docs/wiki/features/public-api.md`, `docs/wiki/features/mcp-connector.md`; ранбуки `docs/ops/public-api.md`, `docs/ops/mcp.md`.

### Поток

```
Стороннее приложение                     AI-ассистент (MCP)
  │                                        │ POST /mcp (без токена) → 401 + resource_metadata
  │                                        │ GET /.well-known/oauth-protected-resource/mcp
  │                                        │ GET /.well-known/oauth-authorization-server
  │                                        │ POST /oauth/register → публичный клиент (source=mcp_dcr)
  ▼                                        ▼
app.ai-budget.pl/authorize  (страница согласия, PKCE S256 для любого клиента; MCP добавляет resource=)
  │ GET  /api/v1/oauth/authorize/preview   (JWT пользователя)
  │ POST /api/v1/oauth/authorize/approve   → OAuthGrant (+ строки OAuthGrantAccount)
  │                                         одноразовый код в Redis на 10 мин (несёт resource)
  ▼
POST /oauth/token  → access на 1 ч + refresh на 90 дн (непрозрачные, хранятся как SHA-256), привязаны к resource
  │
  ├─ resource = null ──────────► /public/v1/*   PublicApiAuthGuard ─┐
  └─ resource = MCP_RESOURCE_URL ► /mcp (инструменты) authenticateMcp ┤
                                                                    ▼
                         PublicApiAuthorizer.authorize(token, {scopes, account, resource, …})
                         читает из БД токен, грант, клиента, пользователя, членство, уровень шифрования
                                                                    ▼
                         public-read.views.ts / адаптеры записи → ExpensesService, IncomesService, BudgetsService
```

### Компоненты

| Часть | Где |
|---|---|
| Бэкенд согласия, приложения разработчика, подключённые приложения (`/api/v1`, `JwtAuthGuard`) | `apps/api/src/modules/oauth/oauth.module.ts` — `oauth-authorize.controller.ts`, `developer-apps.controller.ts`, `connected-apps.controller.ts` |
| Эндпоинт токенов (`/oauth/token`, `/oauth/revoke`, вне `/api/v1`) | `oauth-public.module.ts`, `oauth-token.controller.ts`, `oauth-token.service.ts` (обмен кода, ротация refresh, отзыв) |
| Гранты, клиенты, scopes, коды | `oauth-grants.service.ts`, `oauth-clients.service.ts`, `oauth-scopes.ts`, `oauth-code.ts`, `oauth-crypto.util.ts`, `redirect-uri.util.ts`, `app-name.util.ts` |
| Флаги | `oauth.config.ts` (`isPublicApiEnabled`), `mcp.config.ts` (`isMcpEnabled`, значения по умолчанию для issuer, resource и URL согласия), `guards/public-api-enabled.guard.ts`, `guards/mcp-enabled.guard.ts` |
| Дополнения сервера авторизации для MCP | `oauth-metadata.controller.ts` (`.well-known`), `oauth-register.controller.ts` + `oauth-register.service.ts` (DCR), `oauth-resource.util.ts`, `oauth-scope-policy.ts`, `ip-bucket.util.ts`, `register-body-limit.ts` |
| Крон очистки | `oauth-token-cleanup.cron.ts` — ежедневно в 03:30: истёкшие токены, гранты без аккаунтов, неиспользуемые DCR-клиенты |
| Ресурсный сервер | `apps/api/src/modules/public-api/` — контроллеры аккаунта(ов), категорий, расходов, доходов, бюджетов, аналитики |
| Общая авторизация | `public-api-authorizer.service.ts`; `guards/public-api-auth.guard.ts` (тонкий адаптер для REST), `guards/public-write.guard.ts`, декораторы `@RequireScopes`, `@TokenOnly`, `@ConnectionLevel`, `@PublicWrite` |
| Чтение и запись | `public-read.views.ts` (общие для REST и MCP), `public-*.query.ts`, `public-*-write.adapter.ts`, `public-analytics.service.ts`, `public-idempotency.util.ts`, `list-feed.util.ts`, `cursor.util.ts`, `public-encryption-fields.ts` |
| Ошибки и лимиты | `public-api-error.ts`, `filters/public-api-exception.filter.ts`, `public-api-rate-limit.service.ts` |
| Справочник | `public-api/docs/` — Swagger UI на каждом языке (`texts.{en,pl,ru}.ts`, `guide.{en,pl,ru}.md`), `openapi.ts`, `public-docs.controller.ts` |
| MCP-эндпоинт | `apps/api/src/modules/mcp/` — `mcp.controller.ts` (без состояния, новый SDK-сервер на каждый запрос), `mcp-auth.ts`, `mcp-body-limit.ts`, `mcp-server.factory.ts`, `mcp-tools.ts` (девять инструментов чтения) |
| Раздел «API apps» в админке | `apps/api/src/modules/admin/admin-oauth-clients.controller.ts`, `apps/admin/src/app/api-apps/page.tsx` |
| Экраны приложения | `apps/mobile/app/authorize.tsx` поверх `src/components/oauth-consent/`, `src/features/oauth-consent/`, `src/hooks/useOAuthConsentResume.ts`; `app/settings/developers.tsx`, `app/settings/connected-apps.tsx`; сторы `developerAppsStore.ts`, `connectedAppsStore.ts` |
| Маршрутизация и CORS | `apps/api/src/global-prefix-exclusions.ts` (`public/(.*)` и каждый путь OAuth/MCP отдельно), `apps/api/src/cors-options.ts`, nginx `docker/nginx/api-public.conf` |

### Таблицы БД

- `oauth_clients` (`OAuthClient`) — публичный `clientId` (`aba_ci_…`), `secretHash` (null у публичных клиентов), `redirectUris`, `status` (`active`/`blocked`), `isVerified`, переопределённые лимиты клиента, `source` (`manual`/`mcp_dcr`), допускающий null `ownerUserId` (null у самостоятельно зарегистрированных клиентов), мягкое удаление `deletedAt`
- `oauth_grants` (`OAuthGrant`) — пара «клиент × пользователь», `scopes`, `lastUsedAt`, `revokedAt`, `revokedBy` (`user`/`client`/`admin`/`reuse_detected`/`client_deleted`); один активный грант на пару обеспечивает частичный уникальный индекс `oauth_grants_active_client_user_key`, который существует только в SQL миграции
- `oauth_grant_accounts` (`OAuthGrantAccount`) — аккаунты, к которым может обращаться подключение
- `oauth_tokens` (`OAuthToken`) — `kind` (`access`/`refresh`), уникальный `tokenHash`, `expiresAt`, `rotatedAt`, `resource`
- Коды авторизации живут только в Redis (`oauth:code:<sha256>`). У `Expense`, `Income` и `Budget` есть `createdByOAuthClientId`; в `ExpenseSource`/`IncomeSource` добавлен `api`

### Ключевые правила

- **Одно ядро авторизации.** Решает, может ли bearer-токен что-то сделать, только `PublicApiAuthorizer.authorize`; REST-guard передаёт `resource: null`, `/mcp` — `MCP_RESOURCE_URL`. Вторую проверку в слое MCP не добавлять.
- **Непрозрачные токены, читаются из БД на каждом запросе, без кэша** — строка токена, `revokedAt` гранта, статус клиента, `isActive` пользователя, текущее членство выдавшего доступ, уровень шифрования, — поэтому отзыв, блокировка или понижение роли останавливают доступ уже на следующем запросе. Токены, коды и секреты хранятся только как хэши SHA-256 и никогда не логируются; `scrubSentryEvent` вырезает их из Sentry.
- **Токен работает ровно на одной поверхности.** Без resource — только `/public/v1`; с `MCP_RESOURCE_URL` — только `/mcp`; любой другой `resource` — `invalid_target`. Самостоятельно зарегистрированный клиент обязан передавать `resource`, поэтому до REST API он не дотянется никогда.
- **Грант действует, только пока выдавший его остаётся owner или editor** адресуемого аккаунта; это перепроверяется на каждом запросе и на эндпоинте токенов.
- **Scopes запрещают всё по умолчанию.** Маршрут `/public/v1` без `@RequireScopes` отклоняется; `@TokenOnly()` ставится на отдельные методы, никогда на класс. Действуют текущие scopes гранта, а не токена.
- **Коды одноразовые и при сбое отказывают** (`setStrict` / `takeOnce`); refresh ротирует оба токена, а повторное использование ротированного refresh-токена отзывает весь грант.
- **Уровни шифрования.** Уровень ≥ 2 отклоняется; уровень 1 — только чтение, каждое текстовое поле уровня 1 возвращается как `null` и перечисляется в `encrypted_fields` (`public-encryption-fields.ts`, его стережёт свой spec).
- **Запись идёт через сервисы приложения**, поэтому проверки аномалий, семейная лента и сброс кэшей срабатывают так же, как при записи из приложения. `createdByOAuthClientId` выставляет только сервер, это никогда не поле DTO; `Idempotency-Key` действует в пределах приложения и аккаунта.
- **Лента изменений** листается по ключу `(updated_at, id)` с отставанием 10 секунд по часам БД; любая правка дочерней записи поднимает `updatedAt` родителя через `touchExpenses` / `touchIncomes`.
- **`/mcp` только для чтения из-за набора инструментов**, а не из-за проверки scope: прежде чем добавить пишущий инструмент, нужно решение о политике scopes. Каждый вызов инструмента стоит одну единицу лимита (предварительная проверка подключения передаёт `consumeRateLimit: false`); `initialize` и `tools/list` не учитываются.
- **DCR ограничена от злоупотреблений и при сбое отказывает**: 10 в час на IP (IPv6 — на /64), 300 в час глобально, через `CacheService.incrementWindow`; название продукта (с похожими символами) в `client_name` запрещено. Страница согласия никогда не показывает логотип и ссылку на сайт самостоятельно зарегистрированного клиента — только проверенный хост redirect URI.
- **Выключено — значит 404**, включая собственные парсеры тела у `/mcp` (128 КБ) и `/oauth/register` (16 КБ), которые проверяют флаг на каждом запросе. В опубликованный документ OpenAPI входят только `PublicApiModule` и `OAuthPublicModule`.
- **Страницу согласия нельзя встраивать во фрейм** (`frame-ancestors 'none'`, `X-Frame-Options: DENY` на `app.ai-budget.pl`).

## Общие группы расходов

Постоянные группы (квартира, поездка, общие продукты): их создаёт пользователь приложения, а друзья **без аккаунта** пользуются ими по ссылке в браузере (ABA-640 … ABA-661). Бесплатно на любом тарифе; от злоупотреблений защищают жёсткие лимиты и потолки записей, а не платный доступ. Устройство и инварианты: `docs/wiki/features/shared-groups.md`.

Группы — **отдельная модель, а не `AccountType`**. Участник — это строка `ExpenseGroupMember` с необязательным `userId` (NULL — гость), и любой плательщик, доля или расчёт ссылаются на id участника. `Account` потянул бы за собой категории, бюджеты, кошелёк, `/sync`, аналитику и AI-контекст, а его пользовательские колонки — обязательные FK, которые гость заполнить не может. Поэтому группы не привязаны к аккаунту: вместо `AccountContextGuard` работает `GroupMemberGuard`, а журнал группы не создаёт ни одной строки `Expense` или `Income` — деньги группы не попадают ни в один личный итог.

### Точки входа

```
Приложение (JWT)                Гость в браузере (без аккаунта)     Боты (Telegram / WhatsApp / Slack)
  /groups/*                       /g/:token  (HTML без скриптов)      "group <сумма> …"
  GroupMemberGuard → 404            cookie abg_m → участник             GroupBotService
       │                            CSRF + потолки записей (Redis)           │
       └──────────────┬─────────────────┘                                    │
                      ▼                                                      │
               GroupsService (фасад) ◄───────────────────────────────────────┘
                 ├─ GroupSettlementsService, GroupItemizedExpenseService (создаются фасадом)
                 ├─ group-ledger.ts (чистые функции: доли, балансы, simplifyDebts)
                 └─ каждая запись в журнал: одна $transaction, увеличивающая ExpenseGroup.ledgerVersion
                      │ после коммита (только по желанию участника)
                      ▼
               GroupBudgetMirrorService → моя доля строками Expense в моём аккаунте
```

Расчёты журнала используют калькуляторы поездок (`resolveShares`, `computeBalances`, `simplifyDebts`), подставляя id участника вместо id пользователя; неаннулированный расчёт подаётся как синтетическая запись и гасится в тех же балансах. Расход в чужой валюте конвертируется один раз, при записи, через существующий синглтон `ExchangeRateService`.

### Компоненты

| Часть | Где |
|---|---|
| Маршруты приложения (`JwtAuthGuard` + `GroupMemberGuard` / `GroupOwnerGuard` / `GroupActiveGuard`) | `apps/api/src/modules/groups/groups.controller.ts` |
| Фасад: жизненный цикл, участники, обычные расходы, коды привязки, пуш `group_activity`, примитивы журнала | `groups.service.ts` |
| Расчёты; постатейные расходы | `group-settlements.service.ts`, `group-itemized-expense.service.ts` |
| Чистая математика журнала и валют | `group-ledger.ts`, `group-fx.ts` (+ `group-fx.service.ts`) |
| Позиции и их разбор (калькулятор разделения чека, импортированный) | `group-items.ts`, `group-items.service.ts` |
| Передача владения, наследование, группы без владельца | `group-ownership.service.ts` |
| Слияние участников | `group-merge.ts`, `group-merge.service.ts` |
| Крон напоминаний о балансе (`0 17 * * *`) | `group-reminder.cron.ts`, `group-reminder.ts` |
| Гостевая страница (вне `/api/v1`, `'g/(.*)'`) | `group-guest.controller.ts`, `group-guest.service.ts`, `helpers/group-guest-page*.ts` (11 языков) |
| Боты | `group-bot.service.ts`, `group-bot.ts`; отрисовка — `handlers/group.handler.ts` каждого бота |
| Зеркало в бюджет (свой модуль; проход `30 3 * * *`) | `group-budget-mirror.*.ts` |
| Общие типы | `packages/shared-types/src/entities/group.ts`, `packages/shared-types/src/dto/group.ts` |
| Приложение | `apps/mobile/app/groups/`, `src/components/groups/` (телефон + десктоп), `src/stores/groupStore.ts` (только сервер, только онлайн), `src/features/groups/` |

### Таблицы базы данных

- `expense_groups` (`ExpenseGroup`) — `name`, `currencyCode`, `status` (`active`/`archived`), `guestToken` (128-битный токен-пропуск), `guestAccess`, `ownerUserId` (FK `SetNull`), `orphanedAt`, `ledgerVersion`, `archivedAt`
- `expense_group_members` (`ExpenseGroupMember`) — необязательный `userId`, `displayName`, `claimTokenHash` (sha256 секрета гостевой cookie), реквизиты для получения денег, состояние напоминаний, `removedAt`, `mergedIntoMemberId`, настройки зеркала в бюджет
- `group_expenses`, `group_expense_shares` — расход (всегда в валюте группы; исходная сумма и курс хранятся для показа) и доля каждого участника
- `group_expense_items`, `group_item_claims` — позиции постатейного расхода и кто их забрал
- `group_settlements` — платежи; аннулируются, но не удаляются
- `group_member_events` — `owner_transferred`, `member_merged`, `claim_reset`
- `group_cash_links`, `group_cash_suggestions` — зеркало в бюджет: связи денежных движений группы с личными записями и ожидающие предложения

### Ключевые правила

- **Не встраивать группы в `Account`/`Expense`.** Запись в журнал никогда не создаёт личную строку; единственное исключение — зеркало в бюджет, которое включают по желанию и которое работает после коммита для того участника, который его включил.
- **Любой входящий id участника, расхода, расчёта и позиции заново привязывается к группе** (`{ id, groupId }`, у участников ещё `removedAt: null`). Группа берётся из гарда (приложение) или токена (гость), никогда из тела запроса.
- **Гость определяется только по хэшу секрета из cookie `abg_m`**, никогда по полю формы. Код восстановления передаётся в теле POST, никогда в URL; GET ничего не меняет. Неизвестный, отключённый и удалённый токены отдают побайтно одинаковые страницы.
- **Расчёт** проверяется по текущим балансам до любой записи и фиксируется через CAS по `ledgerVersion`. Платёж только уменьшает оба баланса и никогда не меняет их знак (сумма сохраняется урезанной). Каждая запись в журнал увеличивает `ledgerVersion` внутри своей транзакции.
- **Потолки гостевых записей при сбое закрываются** (`CacheService.incrementWindow`) и списываются только после проверки участника и CSRF.
- **Смена ссылки сбрасывает все привязки**; сброс привязки затрагивает только одну строку.
- **Группа не удаляется каскадом вместе с владельцем**: любой путь, завершающий аккаунт, сначала вызывает `GroupOwnershipService`, а каждая смена владельца — CAS по текущему `ownerUserId`.
- **Валюта конвертируется один раз, при записи, и никогда при чтении**; при неизвестном курсе запись отклоняется (`FX_RATE_UNAVAILABLE`), ручной курс ограничен трёхкратным отклонением от курса провайдера.
- **Разбор позиций превращается в обычные строки долей** в той же транзакции, что увеличивает `ledgerVersion`; журнал позиции не читает.
- **Напоминания** — только пользователям приложения (гостям никогда), не больше одного пуша на пользователя в сутки по UTC, раз в неделю на эпизод, не больше 4 за эпизод; крон никогда не пишет в журнал.
- **Тексты никогда не обещают «минимальное число переводов»** — `simplifyDebts` жадный.


## Недавно удалённые

30 дней, в течение которых мягко удалённый расход или доход можно увидеть в списке и восстановить. Серверная часть работает, интерфейса в приложении пока нет. Подробнее: `docs/wiki/features/recently-deleted.md`.

### Компоненты

| Часть | Где |
|---|---|
| Маршруты (`JwtAuthGuard` + `AccountContextGuard`; восстановление добавляет `ViewerBlockGuard`) | `apps/api/src/modules/recently-deleted/recently-deleted.controller.ts` |
| Список и восстановление | `recently-deleted.service.ts` |
| Срок хранения (30 дней) | `recently-deleted.constants.ts` |

### Таблицы базы данных

Своих нет. Читаются строки `expenses` и `incomes` с `isDeleted = true`; колонки `deletedAt` нет — временем удаления служит `updatedAt`, потому что каждый путь удаления его обновляет, а удалённую строку больше никто не правит.

### Ключевые правила

- **Окончательного удаления нет намеренно**: мягко удалённые строки — это ещё и надгробия синхронизации, а жёсткое удаление упёрлось бы в FK с `Restrict` (`AccountTransfer.linkedIncome`, `PurchaseRequest.plannedExpense`). Строки старше 30 дней просто перестают показываться и восстанавливаться.
- **Не писать в мягко удалённую строку**, иначе её 30 дней начнутся заново.
- Id ищутся как `OR: [{ id }, { clientId }]`, а записывается найденный серверный PK.
- Погашение не восстанавливается, пока его долг удалён (`debt_deleted`); доход не восстанавливается, пока удалён связанный с ним `AccountTransfer` (`transfer_deleted`).
- Восстановление увеличивает `syncVersion`, чтобы другие устройства снова подтянули строку.
- Известные пробелы: у восстановленной суммы по разделённому чеку гостевые ссылки не оживают, и восстановление не пишет ревизию.


## История правок транзакций

В общем аккаунте (от 2 участников) каждая правка расхода или дохода, затронувшая отслеживаемое поле — `amount`, `currencyCode`, `categoryId`, `description`, `merchant`, `date`, — сохраняет ревизию с автором и разницей `{ поле: { from, to } }`, чтобы участники видели «Анна изменила: 12 → 15». Пока есть только API, интерфейса в приложении нет. Подробнее: `docs/wiki/features/transaction-edit-history.md`.

### Компоненты

| Часть | Где |
|---|---|
| Запись и выдача (`TransactionRevisionsService`, своего контроллера нет) | `apps/api/src/modules/transaction-revisions/transaction-revisions.service.ts` |
| Чистое сравнение отслеживаемых полей | `transaction-revision.util.ts` |
| Маршруты чтения `GET /expenses/:id/revisions`, `GET /incomes/:id/revisions` | `expenses.controller.ts`, `incomes.controller.ts` |
| Кто вызывает `record()` | `ExpensesService.update`, `IncomesService.update` — из контроллеров и из обработчиков `/sync` (`sync/handlers/expense.handler.ts`, `income.handler.ts`) |

### Таблицы базы данных

- `transaction_revisions` (`TransactionRevision`) — `accountId` (каскад), `entityType` (`expense`/`income`), `entityId`, `userId` (`SetNull`), `changes` (JSON), `createdAt`; для каждой транзакции хранятся только 20 последних

### Ключевые правила

- **Пишется внутри `$transaction` обновления**, никогда в фоне без ожидания.
- **Оба пути обновления обязаны передавать id автора** (`req.user.id` в контроллере, `userId` в обработчиках `/sync`); вызов без него молча ничего не записывает.
- **Зашифрованные строки пропускаются**: у строки с `encryptedPayload` с любой стороны открытые колонки обнулены, и история в открытом виде не должна копировать зашифрованные значения. При `encryptionTier >= 1` `description` и `merchant` — шифротекст, и в разницу они не попадают.
- В аккаунтах с одним участником ничего не пишется.
- Сервис внедряется как `@Optional()` в оба сервиса, чтобы спеки, создающие их позиционно, продолжали компилироваться.


## Аналитика по всем аккаунтам

Расходы и доходы по всем аккаунтам, в которых состоит пользователь, в валюте отображения за выбранный период: итоги со сравнением с прошлым периодом, строка на каждый аккаунт, категории, объединённые по названию, помесячные столбцы, необязательные **группы аккаунтов** (Pro) и один сводный отчёт PDF / Excel / CSV с теми же цифрами, что на экране. Подробнее: `docs/wiki/features/all-accounts-analytics.md`.

### Компоненты

| Часть | Где |
|---|---|
| `GET /all-accounts/analytics`, `POST /all-accounts/reports` (только `JwtAuthGuard`) | `apps/api/src/modules/all-accounts/all-accounts.controller.ts` (период не длиннее 1096 дней) |
| CRUD `/account-groups` и аналитика по группе (`@RequireTier('pro')`) | `account-groups.controller.ts`, `account-groups.service.ts` |
| Загрузка журнала (`loadLedger`, кэш 120 с) | `all-accounts.service.ts` |
| Чистая агрегация (`aggregateLedger`) | `all-accounts.util.ts` |
| Сводный отчёт | `consolidated-report.service.ts` |
| Общие типы | `packages/shared-types/src/dto/all-accounts.ts` |
| Приложение | `app/all-accounts` → `src/components/all-accounts/` (телефон + десктоп), `src/features/all-accounts/`, `src/components/reports/ReportScopePicker.tsx` |

### Таблицы базы данных

- `account_groups` (`AccountGroup`) — принадлежит пользователю (каскад), `name`; не больше 20 на пользователя
- `account_group_accounts` (`AccountGroupAccount`) — связка `(groupId, accountId)`, каскад с обеих сторон
- Сводный отчёт — обычная строка `generated_reports` (`GeneratedReport`) с `accountId = null`, владелец — `userId`, срок жизни 7 дней

### Ключевые правила

- **Единственная граница доступа — членство.** У контроллеров нет `AccountContextGuard`; `exclude` и аккаунты группы только сужают набор аккаунтов пользователя и никогда не служат белым списком.
- **Экран и файл строятся из одних и тех же `loadLedger` + `aggregateLedger`** — второго способа считать итоги быть не должно.
- **Строки с пометкой** (запланированные, суммы по разделённым чекам, переводы между двумя включёнными аккаунтами) показываются, но в итоги не входят.
- Категории объединяются по **отображаемому названию**, никогда по id; подкатегория сворачивается в родительскую.
- Аккаунты с шифрованием уровня 2 перечисляются, но не запрашиваются.
- Группы — Pro на каждом маршруте (сервис отчётов повторяет проверку для `groupId`); после понижения тарифа группы сохраняются, но скрыты до следующего повышения.
- Суммы конвертируются через `common/utils/fx.ts`; сумма без курса не учитывается и выставляет `fxApproximate`.


## Чистый капитал

Деньги + инвестиции + долги перед пользователем − долги самого пользователя по всем аккаунтам, в которых он состоит: сейчас и на конец каждого из 12 последних месяцев, в валюте отображения (ABA-799). Виджет «Чистый капитал» на главной (только кошелёк текущего аккаунта) открывает этот экран. Подробнее: `docs/wiki/features/net-worth.md`.

### Компоненты

| Часть | Где |
|---|---|
| `GET /net-worth?exclude=` (только `JwtAuthGuard`) | `apps/api/src/modules/insights/net-worth.controller.ts` |
| Восстановление истории и конвертация (кэш 10 мин под ключом `nw:{userId}:{currency}:{excluded}`) | `net-worth.service.ts`, чистый `net-worth.util.ts` |
| Приложение | `app/net-worth.tsx` → `src/components/net-worth/NetWorthView.tsx`, `src/features/net-worth/` |

### Таблицы базы данных

Своих нет. **История не хранится, а восстанавливается**: баланс на конец месяца — это сегодняшний баланс кошелька минус все движения с более поздней датой; активы восстанавливаются из `InvestmentTransaction` и оцениваются по `AssetPriceHistory` (иначе по средней цене покупки, и месяц помечается `approximate`); долги учитываются с даты возникновения за вычетом погашений к этому моменту.

### Ключевые правила

- **Никогда не читать `req.accountId`** и не считать `exclude` белым списком — граница доступа это членство. Аккаунты уровня шифрования 2 перечисляются, но не суммируются.
- **Источники движений должны совпадать с `buildWalletBalanceRow`**, иначе история и сегодняшняя цифра разойдутся на текущем месяце.
- Прошлые месяцы конвертируются по курсам на конец того месяца (`HistoricalRateService.getMonthEndRates`); сумма с неизвестным курсом не учитывается и выставляет `fxApproximate`.
- Инвестиции оцениваются по сохранённой `Asset.currentPrice`; к Twelve Data на этом пути обращений нет.

## Расходы домохозяйства (автомобили, питомцы, дети, коммунальные услуги)

Четыре модуля отвечают на вопрос «во сколько мне это обходится»: машина (`vehicles`), питомец (`pets`), ребёнок (`children`) и коммунальные счета жилья (`utilities`). Собственных денег ни один из них не создаёт — каждый прикрепляет типизированную запись к **уже существующему расходу** и считает итоги по нему. Страницы фич: `docs/wiki/features/vehicle-fuel-log.md`, `docs/wiki/features/pet-costs.md`, `docs/wiki/features/child-costs.md`, `docs/wiki/features/utility-bill-readings.md`. У коммуналки есть одно исключение из правила «собственных денег не создаёт»: отметка платежа по плану предоплаты как оплаченного создаёт расход (см. ниже «Коммунальные счета и планы оплат»).

### Общая схема

```
Expense (шифруется при E2EE, на горячем пути синхронизации — не меняется)
  ├─ FuelLog        1:1  литры, пробег, полный бак          (vehicles)
  ├─ VehicleCost    1:1  kind: fuel|service|insurance|...   (vehicles)
  ├─ PetCost        1:1  kind: food|vet|grooming|...        (pets)
  ├─ UtilityReading 1:1  потребление, единица, unitPrice    (utilities)
  ├─ ExpenseChild   n:m  доля на каждого ребёнка            (children)
  └─ ExpenseItem.childId  одна строка чека → один ребёнок   (children)

Правила категорий (vehicles, pets, children):
  entity.categoryRules / Child.categoryIds
    └─ apply*CategoryRules ── пишет строки с source = 'category'
         ├─ после создания / изменения / массовой правки расхода и push синхронизации (fire-and-forget)
         └─ ежедневный догоняющий крон — для импортов и других кронов
```

- **Отдельные таблицы, а не колонки `Expense`**: строка расхода зашифрована и постоянно синхронизируется, поэтому запись фичи живёт рядом и не может сломать список транзакций.
- **Автомобили, питомцы и дети — три намеренно параллельные реализации**, а не общий слой «отслеживаемых сущностей»: такой рефакторинг затрагивает работающие фичи и вынесен в отдельную задачу.
- **Автомобили, питомцы и коммуналка в приложении работают только онлайн** (без зеркала в SQLite; неудачная загрузка — это ошибка с повтором, а не пустой список и не ноль). **Дети — offline-first**: таблицы SQLite, очередь `sync_queue` на устройстве и pull/push через `/sync`.

### Компоненты

| Часть | Расположение |
|---|---|
| Автомобили | `apps/api/src/modules/vehicles/` — `vehicles.service.ts`, чистые `fuel-stats.util.ts`, `vehicle-history.util.ts`, `vehicle-cost-rules.util.ts`, `service-interval.util.ts`, `vehicle-renewal.util.ts` |
| Кроны автомобилей | `expenses/category-rules.cron.ts` (04:30, общий догон правил категорий детей, автомобилей и питомцев), `vehicle-renewal.cron.ts` (08:00 — даты страховки, техосмотра и сервиса, напоминание по пробегу) |
| Журнал заправок из ботов | `apps/api/src/common/bot-receipt-fuel.ts` — кнопка «Добавить в журнал заправок» после отсканированного чека АЗС в Telegram, WhatsApp и Slack |
| Питомцы | `apps/api/src/modules/pets/` — `pets.service.ts`, `pet-history.util.ts`, `pet-cost-rules.util.ts` |
| Кроны питомцев | `expenses/category-rules.cron.ts` (04:30, общий догон правил категорий детей, автомобилей и питомцев), `pet-reminder.cron.ts` (08:15 — даты прививок и обработки от паразитов) |
| Дети | `apps/api/src/modules/children/` — `children.service.ts`, `child-product-rules.service.ts`, `child-statement.service.ts` + `child-statement.pdf.ts`; `ExpenseChildrenController` вешает маршруты отнесения на `/expenses` |
| Крон и синхронизация детей | `expenses/category-rules.cron.ts` (04:30, общий догон правил категорий детей, автомобилей и питомцев); `modules/sync/handlers/child.handler.ts`, `expense-child.handler.ts` |
| Расчёт отнесения на детей | `apps/api/src/common/utils/child-attribution.ts`, зеркало в `packages/shared-utils` |
| Коммунальные услуги | `apps/api/src/modules/utilities/` — `utilities.service.ts`, `utility-document.service.ts` (чтение счёта), `service-cost.service.ts` (стоимость по услугам), чистые `utility-stats.util.ts`, `common/utils/service-payments.ts`, `common/utils/detect-service.ts` |
| Планы оплат | `apps/api/src/modules/installments/` — `installments.service.ts`, `payment-bill.service.ts`, `installment-schedule.util.ts`, `installment-reminder.cron.ts` (09:00) |
| Счета в Telegram-боте | `apps/api/src/common/bot-receipt-utility.ts` |
| Приложение | `src/components/{vehicles,pets,children}/` (телефон + `desktop/`), `src/features/{vehicles,pets,children}/`, `app/utilities/index.tsx`; списки автомобилей и питомцев используют общий `src/utils/accountListCache.ts` |

### Таблицы базы данных

- `vehicles` (`Vehicle`) — `name`, `fuelType`, `categoryRules` (JSON `[{ categoryId, kind }]`), даты продления, `nextServiceOdometer`, `serviceOdometerNudgedFor`, `serviceIntervalKm`, `lastServiceKm`, `isDeleted`
- `fuel_logs` (`FuelLog`) — уникальный `expenseId`, `vehicleId`, `liters`, `odometerKm`, `isFullTank`
- `vehicle_costs` (`VehicleCost`) — уникальный `expenseId`, `vehicleId`, `kind`, `source`
- `pets` (`Pet`) — `name`, `species`, `birthday`, `nextVaccinationDate`, `nextParasiteTreatmentDate`, `categoryRules`, `isDeleted`
- `pet_costs` (`PetCost`) — уникальный `expenseId`, `petId`, `kind`, `source`
- `children` (`Child`) — `name` (шифруется на уровне 1), `color`, `archivedAt`, `categoryIds`, `clientId`, поля синхронизации и шифрования; уникальные `(accountId, name)` и `(accountId, clientId)`
- `expense_children` (`ExpenseChild`) — уникальная пара `(expenseId, childId)`, `share` (доли одного расхода в сумме дают 1), `source`, мягкое удаление
- `product_child_rules` (`ProductChildRule`) — выученная подсказка «товар → ребёнок», уникальная `(accountId, productKey)`; хранится только на сервере
- `expense_items.child_id` — отнесение строки чека
- `utility_readings` (`UtilityReading`) — уникальный `expenseId`, `kind`, `consumption`, `unit`, `propertyLabel`, `unitPrice`, период, показания счётчика, `fixedCost`, `bill` (JSON: поставщик, тариф, начисления)
- `installment_plans` (`InstallmentPlan`) — `name`, `totalAmount`, `currencyCode`, `paymentCount`, `categoryId`, `status`, `service` (null = покупка в рассрочку), `propertyLabel`
- `installment_payments` (`InstallmentPayment`) — уникальная пара `(planId, seq)`, `dueDate`, `amount`, `status`, `expenseId` (просто id, без внешнего ключа), `payoffId`, `payoffAmount`, `payoffLinked`
- `installment_payment_bills` (`InstallmentPaymentBill`) — файл и показания ещё не оплаченного счёта, по `paymentId`
- `bill_service_rules` (`BillServiceRule`) — уникальная пара `(accountId, key)`, `service`; ответ пользователя, за что этот счёт

### Ключевые правила

- **Привязка к аккаунту**: каждый запрос фильтрует по `accountId`; id расхода принимается как PK или `clientId`, а записывается **найденный PK**, никогда не сырой параметр маршрута. Все изменения закрыты `ViewerBlockGuard`.
- **Валюта отображения — от вызывающего**: итоги переводятся в `req.user.currencyCode` через `common/utils/fx.ts`; сумма без известного курса показывается в списке, но не входит ни в один итог и выставляет `fxApproximate`. Мягко удалённые расходы не учитываются никогда; коммуналка и дети не считают и запланированные расходы, дети — ещё и split-дебиторку (`isSplitReceivable`, но не `isDebt`).
- **Решение человека не отменяется**: ручная запись хранит `source: null`; правило трогает только расходы без записи или с записью `source = 'category'`. Снятие оставляет принадлежащую человеку строку с `kind = 'none'` (у детей — мягко удалённую), чтобы правило её не вернуло: у автомобилей всегда, у питомцев — только если категорию забирает правило живого питомца. `none` исключается из всех цифр.
- **Один расход — одна запись по машине**: расход либо заправка, либо другой расход на машину, но не то и другое сразу — каждая запись удаляет вторую строку. Чтение заправок фильтрует ещё и по текущему `accountId` расхода, поэтому расход, перенесённый в другой аккаунт, уходит из статистики исходного.
- **Отнесение целого расхода и отдельных строк на детей взаимоисключающи** в пределах одного расхода; побеждает последняя запись.
- **У детей самые строгие требования к приватности**: `Child` хранит только имя, цвет и признак архива; имя никогда не пишется в логи и не уходит в телеметрию, модель или общие (community) слои, а на зашифрованном аккаунте сервер видит только `enc:<clientId>`. Модель в фиче не вызывается нигде; выученные правила по товарам — только подсказки.
- **Выписка по ребёнку**: Pro, только редакторы, `encryptionTier === 0`, не больше 24 месяцев, отправляется один раз через `@Res()`; приложение с чеками ограничено 150 чеками, 40 МБ всего и 3 МБ на изображение. Это сводка введённых пользователем данных, а не юридический документ.
- **Перенос в другой аккаунт** (автомобили, дети): только сущность, на которую ничего не отнесено на живых расходах, и только в аккаунт, где вызывающий владелец или редактор; правила категорий и правила по товарам не переносятся.
- **Порядок маршрутов**: `GET`/`DELETE /vehicles/fuel-logs/:expenseId`, `DELETE /vehicles/costs/:expenseId` и `GET`/`DELETE /pets/costs/:expenseId` объявлены раньше `:id`.
- **Напоминания** (автомобили, питомцы) листают таблицу через `paginateById`, отправляют пуши под переключателем `subscription_renewal`, а метод с `@Cron` не принимает аргументов: библиотека кронов вызывает его со своими аргументами, и параметр `today` со значением по умолчанию получил бы один из них. Прошедшие даты не срабатывают; сервер даты вперёд не переносит.

### Коммунальные счета и планы оплат

```
PDF / фото ── POST /utilities/read-document ── один запрос ИИ, ничего не сохраняется
   ├─ счёт оплачен      → UtilityReading у расхода
   ├─ счёт не оплачен   → InstallmentPlan с одним платежом + InstallmentPaymentBill
   └─ график платежей   → InstallmentPlan, по платежу на строку

InstallmentPayment ── отметка об оплате ──► создаёт Expense или привязывает уже записанный
                                             └─ ожидавший счёт переходит к этому расходу
```

- **Одна сущность плана**: `service` определяет, покупка это (экран долгов) или домашняя услуга (коммунальные). Неоплаченные платежи учитываются в бюджете, прогнозе денежного потока и Safe-to-Spend.
- **Неоплаченный счёт — не трата**: это ожидающий платёж, а не расход и не `isPlanned`.
- **Привязка записанного расхода**: `GET /installments/:id/matches` предлагает расходы в той же валюте, с суммой в пределах 1 единицы или 1%, от 15 дней до срока и до 31 дня после. Без подтверждения пользователя ничего не привязывается.
- **Стоимость по услугам** (`GET /utilities/costs`, 12 месяцев по месяцу оплаты): расход считается один раз, по первому известному признаку: выбор пользователя для него, показания, план, выбор для продавца, название, `other`. Названия разбираются по спискам слов, без модели. Вне категории счетов учитываются только поставщик, однозначная фраза или название целиком.
- **Выбор не запоминается для продавца**, если расход личный, зашифрованный или это уведомление банка без продавца.
- **Счета месяца** (`insights/bills-checklist`): платёж по плану и повторяющийся расход на те же деньги — одна строка.

## Расчётный цикл кредитной карты

Аккаунт можно пометить как кредитную карту: день выписки, день платежа и необязательный кредитный лимит. Экран кошелька показывает траты текущего цикла, даты выписки и платежа и полоску использования лимита; за 3 дня до срока платежа API присылает напоминание с суммой закрытой выписки. Погашение карты — обычный перевод между аккаунтами. Устройство и инварианты: `docs/wiki/features/card-statement-cycle.md`.

### Компоненты

| Часть | Где |
|---|---|
| Маршруты `GET`/`PUT`/`DELETE /card-cycles` (`JwtAuthGuard` + `AccountContextGuard`, запись — `ViewerBlockGuard`) | `apps/api/src/modules/card-cycles/card-cycles.controller.ts` |
| Сводка (текущий цикл, траты, использование лимита, срок платежа, закрытая выписка) | `card-cycles.service.ts` |
| Напоминание (ежедневно в 09:00, `paginateById`, пуш владельцу аккаунта) | `card-cycle-reminder.cron.ts` |
| Правила дат цикла (дублированная пара) | `apps/api/src/common/utils/card-cycle.ts` ↔ `packages/shared-utils/src/formatting/card-cycle.ts`, паритет в `cardCycleParity.test.ts` |
| Приложение | `apps/mobile/src/components/wallet/CardCycleSection.tsx` |

### Таблицы базы данных

- `card_cycle_settings` (`CardCycleSetting`) — одна строка на аккаунт (уникальный `accountId`, удаляется каскадно вместе с `Account`): `currencyCode`, `statementDay`, `dueDay`, `creditLimit` (может быть пустым), `lastRemindedDueDate`

### Ключевые правила

- **Отдельная таблица, а не поле `WalletBalance`**: строка баланса заводится на валюту, карта — на аккаунт. Только на сервере: зеркала в SQLite нет, поэтому веб работает без изменений.
- **Граница цикла — дата операции (`Expense.date`)**; у банков, которые режут по дате проводки, расхождение может составить день-два.
- **День выписки 29–31 сдвигается на последний день месяца**; сам день выписки относится к закрывающемуся циклу.
- **Траты** не включают удалённые, запланированные и split-receivable строки и считаются только в валюте карты — без пересчёта.
- **Напоминание приходит не больше одного раза на срок платежа**: `lastRemindedDueDate` записывается ДО отправки пуша, чтобы потерянный пуш не повторялся каждый день; при изменении расписания отметка сбрасывается. Пустая выписка не даёт пуша. Используется тип `debt_reminder`, так что напоминание подчиняется переключателю напоминаний о долгах.
- **`card-cycle.ts` — дублированная пара** (API не может импортировать shared-utils во время выполнения) — менять обе копии.
- Никаких советов про проценты и минимальный платёж.

## Лимиты трат по продавцам

Месячный лимит для одного продавца: полоска прогресса на экране «Продавцы» в настройках и пуш на 80% и 100%. От бюджетов не зависит: не меняет ни одной суммы бюджета и не пишет расходы. Устройство и инварианты: `docs/wiki/features/merchant-spending-caps.md`.

### Компоненты

| Часть | Где |
|---|---|
| Маршруты `GET`/`PUT /merchant-caps`, `DELETE /merchant-caps/:id` (`JwtAuthGuard` + `AccountContextGuard`, запись — `ViewerBlockGuard`) | `apps/api/src/modules/merchant-caps/merchant-caps.controller.ts` |
| CRUD, прогресс, хук оповещений `checkAccount` | `merchant-caps.service.ts` |
| Вызов хука (при каждой записи расхода, инъекция через `@Optional()`) | `apps/api/src/modules/budgets/budget-alert.service.ts` — `checkBudgetsForAccount` |
| Тексты пуша | `merchantCapTitle` / `merchantCapBody` в `notification-i18n.ts` |
| Приложение | `apps/mobile/src/components/settings/merchants/MerchantCapsCard.tsx`, `src/features/merchants/` |

### Таблицы базы данных

- `merchant_spending_caps` (`MerchantSpendingCap`) — уникальная пара `(accountId, merchantNormalized)`: `merchantLabel`, `amount`, `currencyCode`, `userId` (получатель пуша), состояние оповещений `lastAlertPeriod` (`YYYY-MM`) + `lastAlertThreshold`

### Ключевые правила

- **Ключ продавца** — `trim().toLowerCase()`, как у правил категорий по продавцу; запрос трат сравнивает `merchant` через `equals` без учёта регистра.
- **Траты** — полная сумма `Expense.amount` в валюте лимита за календарный месяц (разбивка по категориям не используется) за вычетом привязанных возвратов в той же валюте (`sumRefundsForExpenses`), не ниже нуля; удалённые, запланированные и split-receivable строки исключены.
- **Оповещение закрепляется до пуша**: условный `updateMany` по предыдущему состоянию работает как CAS, поэтому при параллельных записях пуш уходит один раз; если отправка не удалась, отметка откатывается. Тип пуша `budget_alert` — действуют тихие часы и переключатель оповещений о бюджете.
- **`checkAccount` никогда не бросает исключений** — он выполняется внутри записи расхода.
- Каждый запрос фильтрует по `accountId`; удаление ищет по `{id, accountId}`. Жёсткий потолок — 30 лимитов на аккаунт, без ограничений по тарифу.

## Gazetka match (промо-газетки)

Пользователь присылает скриншоты или PDF рекламной газетки магазина; сервер распознаёт акции vision-моделью, а приложение показывает **только акции на товары, которые этот пользователь и так покупает**, рядом с его обычной ценой. Админ может загрузить газетку из админ-панели, проверить и опубликовать; при включённом общем слое подтверждённые акции превращаются в ежедневный пуш. Сам сервер газетки никогда не скачивает. Устройство и инварианты: `docs/wiki/features/gazetka-match.md`; ранбук: `docs/ops/leaflets.md`.

### Поток

```
Приложение («Проверить газетку» в списке покупок, меню «Поделиться» Android, зона перетаскивания на десктопе)
  │ POST /leaflets → POST /leaflets/:id/pages (по одному изображению)  или  POST /leaflets/:id/pdf (202, в фоне)
  ▼
LeafletsService ── проверки аккаунта (уровень >= 2 и пустая корзина — отказ)
  │                └─ потолок 10 страниц, затем LeafletBudgetService.consume (админы освобождены)
  ▼
LeafletReaderService (vision) ── сеть, срок действия, строки акций
  └─ сопоставление с пронумерованной обычной корзиной (индекс или null) → строки LeafletItem
  └─ CommunityPromoService.contribute (если COMMUNITY_PROMOS_ENABLED и есть согласие)

Админ-панель → POST /admin/leaflets (изображения или один PDF) → проверка → публикация
  └─ строки CommunityPromoObservation (isAdmin, подтверждают сами по себе)

LeafletPromoPushCron (09:00) ── подтверждённые акции, действующие сегодня
  └─ пользователи с notifyLeafletPromos, покупавшие в этой сети за 90 дней, ≤ 1 пуша в день
```

### Компоненты

| Часть | Где |
|---|---|
| Пользовательские маршруты (`JwtAuthGuard` + `AccountContextGuard`, без блокировки зрителей) | `apps/api/src/modules/leaflets/leaflets.controller.ts`, `leaflets.service.ts` |
| Админские маршруты (`JwtAuthGuard` + `AdminGuard`, отдельный контроллер) | `leaflets-admin.controller.ts`, `leaflets-admin.service.ts` |
| Распознавание | `leaflet-reader.service.ts`, `leaflet-page.util.ts` |
| Обычная корзина, обычная цена, сопоставление по закрытому списку | `leaflet-basket.util.ts`, `leaflet-basket.loader.ts` |
| Лимит страниц (`LEAFLET_PAGES_FREE`/`PRO`/`BUSINESS`, по умолчанию 20/200/500) | `leaflet-budget.service.ts` |
| Общий слой | `community-promo.service.ts`, `community-promo.util.ts` |
| Пуш | `leaflet-promo-push.cron.ts` (09:00; чистка журнала в 03:15, 90 дней), `leaflet-push-match.service.ts`, `leaflet-notification-ledger.service.ts` |
| Очистка (03:30: истёкшие личные газетки, закончившиеся акции) | `leaflet-prune.cron.ts` |
| Приложение | `apps/mobile/app/leaflets/index.tsx`, `src/components/leaflets/` (телефон + десктоп), `src/features/leaflets/`, `src/services/leaflets.api.ts` |
| Страница админки | `apps/admin/src/app/leaflets/page.tsx`, `components/leaflets/` |

### Таблицы базы данных

- `leaflets` (`Leaflet`) — `kind` `personal` (привязана к аккаунту) или `admin` (`accountId` пуст); `source`, `chain`, `validFrom`/`validTo`, `status` (`reading`/`done`/`failed`), счётчики страниц, `publishedAt`/`unpublishedAt`, `expiresAt`
- `leaflet_items` (`LeafletItem`) — распознанные акции: `canonicalName`, `promoPrice`, `regularPrice`, `condition`, `basketName`, `usualPrice`, `addedToListAt`
- `community_promo_observations` (`CommunityPromoObservation`) — без id аккаунта и пользователя: сеть, товар, цена, срок, односторонний `contributorKey`, `trusted`, `isAdmin`, `adminLeafletId`; уникальна для пары «участник — акция»; удаляется на следующий день после `validTo`
- `leaflet_notification_log` (`LeafletNotificationLog`) — одна строка на (аккаунт, акция), о которой ушёл пуш; `id` служит `pushKey` пуша, `openedAt`

### Ключевые правила

- **Газетку никогда не скачиваем** с сайта сети или агрегатора: на входе только то, что загрузил пользователь или админ. **Изображения не сохраняются** — только извлечённые факты.
- **Сопоставление по закрытому списку**: индекс в пронумерованной корзине или `null`, никакого запасного поиска по похожести строк. Товар, который пользователь не покупает, не показывается никогда.
- **Лимит страниц отделён от AI-лимита**, а потолок в 10 страниц проверяется до списания. Админы (`ADMIN_EMAILS`) лимит не расходуют и строку COGS не пишут.
- **Ключ участника для админа выводится на каждую газетку** (`<adminUserId>:<leafletId>`); с ключом «на админа» две газетки одного админа конфликтовали по уникальному ограничению.
- **Опубликованная админская газетка доступна только для чтения**: сначала снять с публикации, потом править.
- **Газетка в `reading` без прогресса 30 минут считается неудачной** — прогресс хранится в памяти и рассчитан на один экземпляр API.
- **`COMMUNITY_PROMOS_ENABLED` по умолчанию выключен**: ничего не собирается, не подтверждается и не рассылается; публикации админа всё равно пишут строки, которые ждут флага. Для подтверждения нужно `COMMUNITY_PROMO_K` (3) участников, из них `COMMUNITY_PROMO_MIN_TRUSTED` (2) доверенных.
- **У пуша порог 20 часов, а не календарные сутки**, поэтому крон в 09:00 с дрейфом всё равно шлёт пуш каждый день, но не чаще раза. Аккаунты уровня 1 не совпадают (продавец зашифрован); уровень 2 отклоняется при распознавании.
- **Тексты** говорят «по данным газетки — проверьте в магазине», никогда «купите сейчас».

## Чеки по e-mail (входящая почта)

Пересылка электронных чеков по почте (ABA-644). Пользователь создаёт личный адрес (`<token>@in.ai-budget.pl`) и настраивает на него правило пересылки в своём ящике; каждое пересланное письмо становится элементом **на подтверждении** во входящих приложения и сохраняется, только когда пользователь его подтвердит. Почту принимает наш собственный SMTP-контейнер, работающий только на приём. **Функция выключена**: `INBOUND_MAIL_ENABLED` по умолчанию не задан, а профиль контейнера запускается только при `INBOUND_MAIL_CONTAINER=true`. Устройство и инварианты: `docs/wiki/features/inbound-e-receipts.md`; ранбук: `docs/ops/inbound-mail.md`.

### Поток письма

```
MTA отправителя ──SMTP :25──▶ контейнер inbound-mail (только inbound-mail-net, без очереди)
   RCPT TO → POST /api/v1/internal/inbound-mail/rcpt { token, remoteIp } → accept | unknown | limited
   DATA    → лимиты размера → SPF/DKIM/DMARC/ARC → разбор MIME в воркере → выбор ОДНОГО документа
           → POST /api/v1/internal/inbound-mail/messages
   ответ   → 250 только после 202 / 409 / 422; 451, если API недоступен; 452 — лимит; 550 — неизвестный токен / провал проверки
API → InboundReceipt(status=received) → process() в режиме fire-and-forget:
        дедупликация → текстовый предфильтр → списание одного сканирования → распознавание (OCR) → pending + пуш
Приложение → баннер / пуш → входящие → карточка подтверждения чека → обычное создание расхода
    → POST /inbound-receipts/:id/confirm { expenseId }
```

### Компоненты

| Часть | Где |
|---|---|
| Пользовательские маршруты (`InboundMailEnabledGuard` + `JwtAuthGuard` + `AccountContextGuard`, запись — `ViewerBlockGuard`) | `apps/api/src/modules/inbound-mail/inbound-mail.controller.ts` |
| Внутренние маршруты (`InternalSecretGuard`: секрет, адрес сокета из частной подсети, без прокси-заголовков) | `inbound-mail-internal.controller.ts`, `guards/internal-secret.guard.ts` |
| Адрес и решение на RCPT | `inbound-mail-address.service.ts` |
| Приём, входящие, подтверждение, отклонение, повтор | `inbound-receipt.service.ts` |
| Дедупликация, предфильтр, квота, распознавание | `inbound-receipt-processor.service.ts` |
| Кроны (повтор зависших каждые 10 мин; очистка ежедневно в 03:30, в том числе при выключенном флаге) | `inbound-mail.cron.ts` |
| Лимиты и сроки хранения | `inbound-mail.config.ts` |
| SMTP-контейнер | `apps/inbound-mail/`, `docker/Dockerfile.inbound-mail`, сервис `inbound-mail` (профиль `inbound-mail`) в `docker-compose.prod.yml` |
| Приложение | `app/settings/email-receipts.tsx`, `app/inbox/email-receipts.tsx`, `app/inbox/email-receipt.tsx`, `src/components/inboundMail/`, `src/stores/inboundReceiptStore.ts` |

### Таблицы базы данных

- `inbound_mail_addresses` (`InboundMailAddress`) — один на пользователя (уникальные `userId` и 16-символьный `token`), `targetAccountId`, `disabledAt`, `rotatedAt`
- `inbound_receipts` (`InboundReceipt`) — `kind` (`receipt`/`forwarding_verification`), `status` (`received` → `processing` → `pending` → `confirmed`/`dismissed` или `duplicate`, `not_a_receipt`, `quota_exceeded`, `unsupported`, `failed`), уникальная пара `(userId, messageIdHash)`, результаты проверок подлинности, единственный выбранный `document`/`documentText` (обнуляется при подтверждении/отклонении), `extraction`, `verificationCode`, `expenseId`, `expiresAt`; в резервные копии аккаунта не попадает

### Ключевые правила

- **Расход из письма никогда не сохраняется автоматически.** Письмо может написать кто угодно; граница безопасности — подтверждение пользователя, а расход создаёт клиент (`source: 'ocr'`) обычным offline-first путём.
- **SMTP-ответ `250` — только после того, как API сохранил письмо**: очереди у контейнера нет, а `451` ничего не стоит, потому что отправитель повторит попытку. **Никаких bounce-писем** — все отказы даются внутри сессии.
- **Внутренний API защищён трижды**: nginx отвечает 404 на `/api/v1/internal/` по **регулярному выражению без учёта регистра**; `InternalSecretGuard` берёт адрес собеседника из сокета, а не из заголовка; контейнер делит с API только сеть `inbound-mail-net`.
- **Лимиты адреса (20 в час, 60 в сутки) резервируются через `incrementWindow` до сравнения и при сбое закрываются**: недоступный Redis даёт `503` → SMTP `451`.
- **Ни одного AI-запроса до дедупликации и текстового предфильтра**; за результат «не чек» списание возвращается.
- **Ничего из упомянутого в письме не скачивается, а тема письма никогда не попадает в модель.**
- **Ключ дедупликации — хеш Message-ID вместе с содержимым**, чтобы повторно использованный Message-ID не глушил последующие чеки.
- **Код подтверждения пересылки Gmail** принимается только после строгих проверок заголовков и DKIM, хранится 30 минут и показывается только в настройках — никогда в пуше.
- **Шифрование уровня 2 не поддерживается** — отказ при создании адреса, на RCPT и при обработке; повышение аккаунта до уровня 2 отключает его адреса в той же транзакции. Уровень 1 разрешён, но срок хранения — 7 дней вместо 30.
- **Каждый пользовательский маршрут с `:id` фильтрует по `id AND userId AND accountId`**; промах — `404`.
- **Очистка по сроку хранения работает и при выключенном флаге.**

## Безопасность

### Поток аутентификации

```
┌─────────────────┐                    ┌─────────────────┐
│     Клиент      │                    │     Сервер      │
└────────┬────────┘                    └────────┬────────┘
         │                                      │
         │  POST /auth/login                    │
         │  { email, password }                 │
         │  ──────────────────────────────────► │
         │                                      │
         │  ◄────────────────────────────────── │
         │  { accessToken, refreshToken }       │
         │                                      │
         │  Безопасное хранение токенов         │
         │  (expo-secure-store)                 │
         │                                      │
         │  GET /expenses                       │
         │  Authorization: Bearer <token>       │
         │  X-Account-Id: <account-uuid>        │
         │  ──────────────────────────────────► │
         │                                      │
         │  Токен истёк? Обновление             │
         │  POST /auth/refresh                  │
         │  { refreshToken }                    │
         │  ──────────────────────────────────► │
         │                                      │
```

### Меры безопасности

- **JWT-токены**: access-токен живёт `JWT_EXPIRES_IN` (по умолчанию `7d`), refresh-токен — 30 дней; каждое обновление возвращает новый refresh-токен (скользящая сессия), JWT stateless, списка отзыва нет
- **Вход через Google**: клиент передаёт Google ID token; сервер проверяет audience (`GOOGLE_OAUTH_CLIENT_IDS`) и `email_verified`, затем находит пользователя по `googleId` или автоматически привязывает по подтверждённому e-mail
- **Учётные данные восстановления**: WebAuthn-ключ, регистрируемый при каждом аутентифицированном запуске на Android, позволяет сессии пережить перенос на новое устройство — `docs/wiki/features/restore-credentials.md`
- **Ограничения частоты**: `ThrottlerGuard` нужно явно ставить в паре с `@Throttle` (глобальный гард не зарегистрирован); критичные для безопасности лимиты вне его используют `CacheService.incrementWindow`, который при недоступности Redis отказывает (fail closed)
- **Безопасное хранение**: Токены хранятся в keychain/keystore устройства
- **Биометрическая аутентификация**: Опциональная разблокировка по отпечатку/лицу
- **Прокси API ключа**: Ключ OpenAI никогда не передаётся клиенту
- **Контекст аккаунта**: Весь доступ к данным фильтруется по accountId + проверка роли
- **CORS**: Настроенные ограничения по источникам
- **Валидация ввода**: Zod схемы и class-validator
- **Защита от prompt injection**: Все пользовательские строки санируются через `sanitizeForPrompt()` перед включением в AI-промпты; контекст пользователя структурно изолирован в JSON-блоке отдельно от инструкций модели; параметр `userPrompt` эндпоинта `/ai/scan-receipt` валидируется (макс. 300 символов) и интерпретируется как пассивная заметка, а не как инструкция

## Оптимизации производительности

### На стороне клиента

- **SQLite**: Локальные данные для мгновенного доступа
- **Оптимистичные обновления**: UI обновляется до подтверждения сервера
- **Ленивая загрузка**: Экраны загружаются по требованию (Expo Router)
- **Кэширование изображений**: Изображения чеков кэшируются локально
- **Кэширование запросов**: React Query со стратегией stale-while-revalidate

### На стороне сервера

- **Кэширование Turbo**: Результаты сборки кэшируются между запусками
- **Redis кэш**: Часто запрашиваемые данные кэшируются
- **Индексы БД**: Оптимизированные запросы по accountId, date, categoryId
- **Пакетные операции**: Синхронизация обрабатывает несколько изменений сразу; уведомления отправляются батчами по 100
- **Пул соединений**: Prisma управляет соединениями с БД; в проде `DATABASE_URL` фиксирует `connection_limit=10` для ограничения пула

### Слой кэширования и троттлинга

- **`CacheService`** (`common/cache/cache.service.ts`): `@Global()` обёртка над ioredis. `delByPrefix` использует курсорный `SCAN` (а не блокирующий `KEYS`) для безопасной инвалидации по префиксу
- **`RedisThrottlerStorage`**: реализует интерфейс `ThrottlerStorage` v5 (пайплайн INCR + PEXPIRE NX + PTTL, `keyPrefix: 'throttle:'`), регистрируется через `ThrottlerModule.forRootAsync`, так что лимиты переживают перезапуск API
- **Кэш UserContext**: `UserContextBuilder.build()` кэширует результат по ключу `uc:{accountId}` (TTL 60с); мутации расходов/доходов вызывают `CacheService.del('uc:{accountId}')`, чтобы следующий AI-запрос быстро пересобрал контекст
- **Параллельные батчи синхронизации**: `SyncService.pushChanges()` обрабатывает массив `changes[]` параллельными батчами по 10, ускоряя крупные ре-синхронизации без неограниченной конкуренции
