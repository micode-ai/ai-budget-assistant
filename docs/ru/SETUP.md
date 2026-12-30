# Руководство по установке

Последнее обновление: 2026-12-29

## Требования

- **Node.js** >= 20.0.0
- **npm** >= 10.0.0
- **PostgreSQL** 14+ (в продакшене 16)
- **Redis** 6.2+ (в продакшене 7; ограничения частоты, кэши, состояние ботов; большинство кэшей обходится без него, но маршруты с ограничением частоты и защитные лимиты отказывают)
- **OpenAI API ключ**
- **Expo CLI** (для мобильной разработки)
- **Android Studio** или **Xcode** (для нативных сборок)
- **Python 3** (необязательно — скрипты проверки wiki и генераторы маркетингового сайта)
- **Docker** (продакшен-стек; локально — по желанию, для PostgreSQL и Redis)

## Установка

### 1. Клонирование репозитория

```bash
git clone https://github.com/micode-ai/ai-budget-assistant.git
cd ai-budget-assistant
```

### 2. Установка зависимостей

```bash
# Установить все зависимости
npm install
```

### 3. Настройка окружения

#### Бэкенд (.env)

Создайте файл `apps/api/.env`:

```env
# База данных
# В продакшене добавьте connection_limit=10, чтобы ограничить пул соединений Prisma
# (как в docker-compose.prod.yml), например ...:5432/ai_budget?connection_limit=10
DATABASE_URL=postgresql://user:password@localhost:5432/budget_assistant

# Redis — ограничения частоты, кэши, состояние ботов, state OAuth
REDIS_URL=redis://localhost:6379

# JWT. Access-токен живёт JWT_EXPIRES_IN (по умолчанию 7d); refresh-токены
# подписываются JWT_REFRESH_SECRET и живут 30 дней (задано в коде), обновляясь при каждом refresh.
JWT_SECRET=your-super-secret-key-minimum-32-characters
JWT_REFRESH_SECRET=another-long-random-secret
JWT_EXPIRES_IN=7d

# Двухфакторный вход (TOTP): 32-байтный ключ (openssl rand -hex 32), которым шифруются секреты в базе.
# Не задан — включить второй фактор нельзя, а те, у кого он включён, войдут только по коду восстановления.
# После начала использования не меняйте.
TOTP_ENC_KEY=

# Вход через Google — client ID OAuth через запятую, принимаемые как audience ID-токена (web,ios,android)
GOOGLE_OAUTH_CLIENT_IDS=

# OpenAI
OPENAI_API_KEY=sk-your-openai-api-key

# Сервер
PORT=3000
# Для локальной разработки не задавайте (по умолчанию localhost:8081 и localhost:3001).
# В ПРОДАКШЕНЕ — только явный список origin через запятую, никогда '*':
# при включённых credentials cors сравнивает '*' как буквальный origin, поэтому
# браузер админки не получает Access-Control-Allow-Origin и вход ломается.
# Например: CORS_ORIGIN=https://admin.ai-budget.pl,https://app.ai-budget.pl
CORS_ORIGIN=
# E-mail, которым разрешён вход в админ-панель
ADMIN_EMAILS=admin@example.com
# Базовый URL гостевых ссылок (разделение чека, общий список покупок, группы) и ссылок отписки
# в письмах; не задавайте (по умолчанию https://api.ai-budget.pl)
APP_PUBLIC_URL=

# Почта (SMTP) для кодов подтверждения, отчётов и писем из админки.
# Письма отправляются, только если заданы SMTP_HOST и SMTP_USER. SMTP_PORT по умолчанию 587.
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
SMTP_FROM=

# Push-уведомления идут через Expo Push API — дополнительная настройка не нужна.

# Telegram — ТОЛЬКО пользовательский бот-ассистент (чат, расходы, голос, фото)
TELEGRAM_BOT_TOKEN=your-telegram-bot-token
TELEGRAM_BOT_USERNAME=
# Если задан — режим webhook (иначе long polling, для разработки)
TELEGRAM_WEBHOOK_URL=
# Секрет, который Telegram присылает в X-Telegram-Bot-Api-Secret-Token; не задан — случайный на процесс
TELEGRAM_WEBHOOK_SECRET=
# Устаревшая — API её больше не читает (служебные алерты переехали в ops-бота ниже)
TELEGRAM_CHAT_ID=

# Ops-бот — ОТДЕЛЬНО от бота-ассистента. Сюда идут алерты о регистрациях,
# платежах, рефералах и запросах на новый банк. Без запасного варианта: не задано — не отправляется.
# Те же имена нужны и как секреты GitHub Actions: через этого бота шлют алерты
# uptime, бэкап, infra-watch, docker-gc и другие плановые воркфлоу.
OPS_TELEGRAM_BOT_TOKEN=
OPS_TELEGRAM_CHAT_ID=
# Необязательный префикс, чтобы в общем ops-канале различать проекты
OPS_PROJECT_NAME=AI Budget

# Связь с разработчиком — ОТДЕЛЬНЫЙ бот поддержки (свой токен, чат и вебхук), никогда
# не бот-ассистент и не ops-бот. Без токена пересылка пропускается. Ранбук: docs/ops/support-bot.md
SUPPORT_TELEGRAM_BOT_TOKEN=
SUPPORT_TELEGRAM_CHAT_ID=
# Публичный адрес API без /api/v1; при старте регистрируется <url>/support-telegram/webhook
SUPPORT_TELEGRAM_WEBHOOK_URL=https://api.ai-budget.pl
# secret_token Telegram; не задан — случайный секрет на процесс (работает, меняется при рестарте)
SUPPORT_TELEGRAM_WEBHOOK_SECRET=
# Код локали, на котором читает разработчик, и база ссылки в админку на карточке
SUPPORT_DEVELOPER_LANGUAGE=ru
SUPPORT_ADMIN_URL=https://admin.ai-budget.pl

# WhatsApp Business Cloud API (Meta). Scope токена: whatsapp_business_messaging.
WHATSAPP_ACCESS_TOKEN=your-meta-access-token
WHATSAPP_PHONE_NUMBER_ID=your-phone-number-id
# Код её не читает; оставлена для справки
WHATSAPP_BUSINESS_ACCOUNT_ID=your-business-account-id
WHATSAPP_VERIFY_TOKEN=your-webhook-verify-token
# HMAC-ключ для проверки подписи входящих вебхуков.
WHATSAPP_APP_SECRET=your-app-secret
# Показывается в мобильном приложении как deep-link wa.me.
WHATSAPP_BUSINESS_PHONE_NUMBER=+1234567890
WHATSAPP_API_VERSION=v21.0
# Одобренный Meta шаблон, заново открывающий 24-часовое окно для еженедельного голосового дайджеста.
# Не задан — WhatsApp не предлагается как канал голосового дайджеста.
WHATSAPP_DIGEST_TEMPLATE=

# DM-бот Slack. Scopes bot-токена: chat:write, im:history, im:read, im:write,
# files:read, files:write (files:write загружает аудио голосового дайджеста; без него
# дайджест приходит текстом). Подписка на события: message.im.
SLACK_BOT_TOKEN=
SLACK_SIGNING_SECRET=
# Следующие две код не читает; оставлены для справки
SLACK_APP_ID=
SLACK_BOT_USER=
# Slack OAuth (установка в несколько workspace)
SLACK_CLIENT_ID=
SLACK_CLIENT_SECRET=
SLACK_OAUTH_REDIRECT_URL=https://api.ai-budget.pl/slack/oauth/callback
# 32-байтный ключ (openssl rand -hex 32) для шифрования токенов workspace при хранении
SLACK_TOKEN_ENC_KEY=

# Stripe (подписки). apiVersion в коде закреплена на
# '2026-01-28.clover', чтобы совпадать с SDK из package-lock.json.
STRIPE_SECRET_KEY=sk_live_or_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_REFERRAL_COUPON_ID=
# Price id читаются по валютам: STRIPE_{PRO,BUSINESS}_{MONTHLY,YEARLY}_PRICE_ID_<CURRENCY>

# Инвестиции — провайдер рыночных данных
TWELVE_DATA_API_KEY=

# Учётные данные восстановления (восстановление сессии на Android). SHA-256 отпечатки
# всех допустимых сертификатов подписи; не задано — функция не запускает свои церемонии.
RESTORE_CREDENTIAL_CERT_FINGERPRINTS=
RESTORE_CREDENTIAL_RP_ID=ai-budget.pl
RESTORE_CREDENTIAL_RP_NAME=

# Ссылки и QR общих групп расходов. Не задан — APP_PUBLIC_URL, иначе https://api.ai-budget.pl.
# В проде https://ai-budget.pl (302 nginx на гостевую страницу API): docs/ops/group-short-link.md
GROUP_SHARE_BASE_URL=

# Публичный API и OAuth-платформа. По умолчанию ВЫКЛ.: если не "true", все /public/* и /oauth/* отдают 404.
PUBLIC_API_ENABLED=false
# MCP-коннектор для AI-ассистентов. Нужен ещё PUBLIC_API_ENABLED=true; иначе /mcp,
# /oauth/register и /.well-known/oauth-* отдают 404. Ранбук: docs/ops/mcp.md
MCP_ENABLED=false
# Необязательные переопределения (абсолютные URL; неверное значение логируется, берётся умолчание)
MCP_RESOURCE_URL=https://api.ai-budget.pl/mcp
OAUTH_ISSUER=https://api.ai-budget.pl
OAUTH_AUTHORIZE_URL=https://app.ai-budget.pl/authorize

# Электронные чеки пересылкой на e-mail. По умолчанию ВЫКЛ. Ранбук: docs/ops/inbound-mail.md
INBOUND_MAIL_ENABLED=false
INBOUND_MAIL_DOMAIN=in.ai-budget.pl
# SMTP-контейнер шлёт его в X-Inbound-Secret; не короче 32 символов, иначе все внутренние вызовы отклоняются
INBOUND_MAIL_SHARED_SECRET=
# TCP-адреса, с которых принимаются внутренние маршруты (адрес сокета, не заголовок); не задано — RFC1918
INBOUND_MAIL_INTERNAL_CIDR=
# Читаются только SMTP-контейнером и скриптами деплоя, не API
INBOUND_MAIL_HOSTNAME=mail-in.ai-budget.pl
INBOUND_MAIL_CONTAINER=false

# Промо-газетки: месячный бюджет страниц по тарифам, отдельно от AI-лимита
LEAFLET_PAGES_FREE=20
LEAFLET_PAGES_PRO=200
LEAFLET_PAGES_BUSINESS=500
# Ограничения загрузки в админке (nginx тоже должен пропускать такой размер тела)
LEAFLET_ADMIN_MAX_PAGES=60
LEAFLET_ADMIN_MAX_MB=50
# Промо от сообщества (подтверждение + ежедневный пуш). По умолчанию ВЫКЛ.; нужен и COMMUNITY_PRICE_SALT
COMMUNITY_PROMOS_ENABLED=
COMMUNITY_PROMO_K=3
COMMUNITY_PROMO_MIN_TRUSTED=2

# Sentry (опционально, для сбора ошибок в продакшене)
SENTRY_DSN=https://<key>@<org>.ingest.<region>.sentry.io/<project>
```

Полный справочник с комментариями — корневой [`.env.example`](../../.env.example). Помимо перечисленного, в нём описаны необязательные параметры настройки с безопасными значениями по умолчанию — `COMMUNITY_*` (карта цен сообщества: соль, k-анонимность, переключатель чтения `COMMUNITY_PRICE_READ_ENABLED`, который не действует, пока `COMMUNITY_CORRELATION_ENABLED` тоже не `true`, минимальная уверенность распознавания, пороги защиты от Sybil), `RECEIPT_CHECK_*` (проверка цен по чеку; `RECEIPT_CHECK_ALERTS_ENABLED` остаётся выключенным до выката по `docs/ops/receipt-price-check-rollout.md`), `SHOPPING_REMINDER_MIN_GAP_DAYS`, суточные лимиты AI на аккаунт `AI_IMPORT_MAX_PDF_PAGES`, `AI_IMPORT_MAX_INFERENCES_PER_DAY`, `AI_SPLIT_MAX_INFERENCES_PER_DAY`, `AI_CATEGORIZE_MAX_PER_DAY` и ограничения `CHILD_STATEMENT_*` на чеки в PDF-выписке по ребёнку. Параметры Inflation Shield `SHIELD_*` перечислены в разделе [Параметры конфигурации](#параметры-конфигурации).

#### Мобильное приложение (.env)

Создайте файл `apps/mobile/.env`:

```env
EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1
# Client ID для входа через Google (web-клиент используется на вебе и, через
# relay ai-budget.pl/oauth/callback, на Android)
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=
```

#### Админ-панель (.env)

Создайте файл `apps/admin/.env.local` (шаблон: `apps/admin/.env.local.example`):

```env
NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
NEXT_PUBLIC_SOCKET_URL=http://localhost:3000
# Только если панель обслуживается по вложенному пути
NEXT_PUBLIC_BASE_PATH=
```

#### Firebase (`google-services.json`)

Файл `apps/mobile/google-services.json` **не хранится в репозитории** — Android
API‑ключ Firebase распознаётся GitHub как секрет. Каждый разработчик подставляет
свою копию локально.

1. Скопируйте шаблон:
   ```bash
   cp apps/mobile/google-services.example.json apps/mobile/google-services.json
   ```
2. Скачайте настоящий `google-services.json` из
   [Firebase Console](https://console.firebase.google.com/) → *Project settings*
   → *Your apps* → Android‑приложение `com.budget.assistant` и замените шаблон.
3. Убедитесь, что Android API‑ключ ограничен по **package name** + **SHA‑1**
   в
   [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials).

Для CI добавьте содержимое файла в секрет GitHub Actions `GOOGLE_SERVICES_JSON`
— воркфлоу `mobile-build` и `mobile-eas-build` записывают его в
`apps/mobile/google-services.json` перед сборкой.

### 4. Настройка базы данных

```bash
# Перейти в директорию API
cd apps/api

# Сгенерировать Prisma клиент
npm run db:generate          # = npx prisma generate

# Выполнить миграции
npm run db:migrate           # = npx prisma migrate dev

# (Опционально) Создать двух тестовых пользователей (при каждом запуске удаляются и создаются заново)
npm run db:seed
```

Изменение `schema.prisma` всегда идёт в одном коммите со своей миграцией (`npx prisma migrate dev --name <name>`): ни CI, ни деплой не поймают пропущенную миграцию, а `/health` остаётся зелёным, пока первый же запрос к новой колонке падает.

### 5. Запуск серверов разработки

```bash
# Из корневой директории — запустить все сервисы
npm run dev

# Или запустить по отдельности:

# Терминал 1 — Бэкенд
cd apps/api
npm run dev

# Терминал 2 — Мобильное приложение
cd apps/mobile
npm run dev                  # expo start

# Терминал 3 — Админ-панель (порт 3001)
cd apps/admin
npm run dev

# Или веб-сборка мобильного приложения в браузере (http://localhost:8081)
npm run dev:web              # из корня
```

## Разработка

### Запуск бэкенда

```bash
cd apps/api

# Режим разработки с hot reload
npm run dev

# Продакшен сборка
npm run build
npm run start:prod

# Запуск тестов
npm test
npm run test:e2e
```

### Запуск мобильного приложения

```bash
cd apps/mobile

# Запустить Expo сервер разработки
npm run dev

# Запустить на iOS симуляторе
npm run ios

# Запустить на Android эмуляторе
npm run android

# Запустить в браузере
npm run web
```

### Запуск тестов

```bash
# Из корня — запустить все тесты
npm test

# Только тесты API
cd apps/api && npm test

# Режим наблюдения (API)
cd apps/api && npm run test:watch

# Отчёт о покрытии (API)
cd apps/api && npm run test:cov

# Проверка типов во всех пакетах
npm run typecheck
```

### Сборка для продакшена

```bash
# Собрать все пакеты
npm run build

# Собрать конкретный пакет (мобильное приложение собирается через Expo/EAS, см. ниже)
npm run build -w @budget/api
npm run build -w admin
```

## Мобильная разработка

### Настройка iOS

1. Установите Xcode из App Store
2. Установите Command Line Tools:
   ```bash
   xcode-select --install
   ```
3. Установите CocoaPods:
   ```bash
   sudo gem install cocoapods
   ```
4. Запустите iOS приложение (нативный проект `ios/` не хранится в репозитории; `expo run:ios` создаёт его при первом запуске):
   ```bash
   cd apps/mobile
   npm run ios
   ```

### Настройка Android

1. Установите Android Studio
2. Установите Android SDK Platform 36 (приложение собирается под API 36 и работает с API 24)
3. Создайте Android Virtual Device (AVD)
4. Настройте переменные окружения:

   **Linux/macOS:**
   ```bash
   export ANDROID_HOME=$HOME/Android/Sdk
   export PATH=$PATH:$ANDROID_HOME/emulator
   export PATH=$PATH:$ANDROID_HOME/platform-tools
   ```

   **Windows (PowerShell):**
   ```powershell
   [Environment]::SetEnvironmentVariable("ANDROID_HOME", "D:\ProgramData\Local\Android\Sdk", "User")
   ```
   Или добавьте переменную `ANDROID_HOME` через Параметры системы → Переменные среды.

5. Запустите Android приложение:
   ```bash
   cd apps/mobile
   npm run android
   ```

> **Важно**: Нативный проект `apps/mobile/android` хранится в репозитории и правится вручную. Не запускайте `npx expo prebuild`: команда перезаписывает проект, а с `--clean` удаляет собственный нативный код. См. `docs/wiki/features/mobile-native-constraints.md`.

> **Важно**: Приложение использует нативную сборку (`expo run:android`), а не Expo Go, так как содержит собственные нативные модули (виджеты, перехват уведомлений, приём файлов через «Поделиться»).

> **Разрешение на геолокацию**: приложение объявляет `ACCESS_COARSE_LOCATION`/`ACCESS_FINE_LOCATION` (Android) и `NSLocationWhenInUseUsageDescription` (iOS) через `expo-location` для опциональной функции «прикреплять локацию к новым расходам». По умолчанию выключено; разрешение запрашивается только когда пользователь включает переключатель (геокодированию адреса с чека разрешение устройства не нужно). Всё уже закоммичено в `android/app/src/main/AndroidManifest.xml` и `app.json`.

### Сборка нативных приложений

#### iOS

```bash
cd apps/mobile

# Сборка для разработки
eas build --platform ios --profile development

# Сборка для продакшена
eas build --platform ios --profile production

# Отправка в App Store (в eas.json нет настроек submit для iOS)
eas submit --platform ios
```

#### Android

```bash
cd apps/mobile

# Сборка APK для тестирования
eas build --platform android --profile preview

# Сборка AAB для Play Store
eas build --platform android --profile production

# Отправка в Play Store (трек production; нужен google-play-service-account.json)
eas submit --platform android
```

Релизы обычно выпускаются через workflow **Mobile Build & Publish** (`.github/workflows/mobile-build.yml`, запуск вручную). Перед продакшен-сборкой поднимите версию до одного и того же значения в `apps/mobile/app.json` и в `apps/mobile/android/app/build.gradle` (`versionName`): иначе сборку остановит `check-release-version.js`. Подробности: `docs/wiki/features/android-releases.md`.

## Развёртывание через Docker

Образы собираются из `docker/Dockerfile.api`, `docker/Dockerfile.admin` и `docker/Dockerfile.inbound-mail`, а запускает их `docker-compose.prod.yml` (см. [Production-деплой](#production-деплой)). Compose-файла для разработки нет: локально в Docker нужны только базы данных, а приложения запускаются через `npm run dev`.

### Локальные PostgreSQL и Redis

```bash
docker run -d --name budget-pg -p 5432:5432 \
  -e POSTGRES_USER=user -e POSTGRES_PASSWORD=password \
  -e POSTGRES_DB=budget_assistant postgres:16-alpine

docker run -d --name budget-redis -p 6379:6379 redis:7-alpine
```

Эти значения совпадают с `DATABASE_URL` и `REDIS_URL` выше.

### Сервисы продакшена

| Сервис | Контейнер | Что это |
|--------|-----------|---------|
| `postgres` | `budget-db-prod` | `postgres:16-alpine`, том `postgres_data` |
| `redis` | `budget-redis-prod` | `redis:7-alpine`, лимит 256 МБ с вытеснением `allkeys-lru`, том `redis_data` |
| `migrator` | `budget-migrator` | Один раз выполняет `prisma migrate deploy`; профиль `migrate` |
| `api` | `budget-api-prod` | NestJS на `node:20-alpine` с `poppler-utils` и `ffmpeg` |
| `admin` | `budget-admin-prod` | Next.js; `NEXT_PUBLIC_API_URL` и `NEXT_PUBLIC_BASE_PATH` — аргументы сборки |
| `inbound-mail` | `budget-inbound-mail-prod` | SMTP-приёмник электронных чеков, порт хоста 25; профиль `inbound-mail` |

Стеку также нужен `POSTGRES_PASSWORD` в `.env.production` (без него `scripts/deploy.sh` останавливается); `POSTGRES_USER` и `POSTGRES_DB` по умолчанию `postgres` и `ai_budget`.

## Production-деплой

Источник истины для прода — закоммиченный `docker-compose.prod.yml` на
Hetzner VPS. Что о нём нужно знать:

- **API не пробрасывает порт на хост** — `budget-api-prod` доступен только
  через docker network; `shared-nginx` (отдельный стек) терминирует TLS
  для `api.ai-budget.pl` и проксирует upstream. Не делай `curl
  localhost:3000` с VPS — работать не будет. Только публичный URL.
- **Volumes** `ai-budget_postgres_data` и `ai-budget_redis_data` ОБЯЗАНЫ
  пережить деплои. Никогда не запускай `docker volume prune`, ни
  с фильтрами, ни без них: этим Docker-демоном пользуются и другие проекты.
- **`env_file`** читается только при создании контейнера (не на
  `docker restart`). Чтобы подхватить новые переменные:
  ```bash
  cd /opt/ai-budget
  docker compose -f docker-compose.prod.yml --env-file .env.production \
    up -d --force-recreate api
  ```

### CI/CD

`.github/workflows/deploy.yml` триггерится на push в `development` при
изменениях в `apps/api/**`, `apps/admin/**`, `apps/inbound-mail/**`,
`packages/shared-types/**`, `packages/shared-utils/**`, `docker/**`,
`docker-compose.prod.yml`, `scripts/deploy.sh`; его можно запустить и вручную.
Workflow:

1. Запускает `api-quality.yml`: линтинг, проверка типов и юнит-тесты пакетов
   API, admin и inbound-mail. Если что-то не прошло, деплой останавливается.
   Одновременно собирает образы API, migrator и admin и отправляет их в
   `ghcr.io/micode-ai` с меткой коммита.
2. Выполняет две проверки, описанные ниже.
3. По SSH на VPS запускает `scripts/deploy.sh`: git reset до этого коммита,
   загрузка образов, `prisma migrate deploy` через сервис `migrator`,
   `up -d --force-recreate api admin`, проверка, что оба отвечают, затем
   `docker image prune -f` + `docker builder prune -af` — чистит build-кэш.
   При `INBOUND_MAIL_CONTAINER=true` запускает и почтовый контейнер.
   Пока API перезапускается, отвечает запасная копия новой версии.
   Если новая версия не отвечает, снова запускаются прежние образы, а run
   завершается ошибкой. Вручную: `bash scripts/deploy.sh rollback`.
4. Verify-step опрашивает `https://api.ai-budget.pl/api/v1/health` до 120с
   и валит run с дампом логов, если сервис не стал healthy.

Перед шагом SSH на раннере выполняются две проверки:

- `scripts/check-no-shared-utils-runtime-import.sh` падает на runtime-`import`/`require` из `@budget/shared-utils` в `apps/api/src`, потому что у API нет шага сборки для пакетов воркспейса (`import type` допустим), и на любом относительном импорте из `apps/api/src` в `packages/` или `apps/`.
- `scripts/check-api-deps-hoisted.js` падает, если lock-файл кладёт runtime-зависимость в `apps/api/node_modules/`: в образ копируется только корневой `node_modules`. Удалите эту запись из lock-файла и снова выполните `npm install --legacy-peer-deps`.

Веб-сборка деплоится отдельно — `.github/workflows/web-deploy.yml` на каждый push в `development` (без фильтра по путям); он же публикует лендинг, блог и справочный центр и задаёт `EXPO_PUBLIC_BUILD_SHA`, чтобы экран «О приложении» показывал `<version>+<short sha>`. Подробности: `docs/wiki/features/web-build-and-hosting.md`.

### Snap-докер заморожен

После аварии 2026-04-27, когда `snap` авто-обновил Docker и угнал
`/var/run/docker.sock` у apt-демона, snap-версия Docker заморожена
и отключена:

```bash
snap refresh --hold docker
snap disable docker
```

Прод-контейнерами должен управлять только apt-`dockerd`. Не включай
snap обратно. Системный data-root — `/var/lib/docker`, его сохраняем.

### Гигиена диска

`scripts/deploy.sh` уже выполняет `docker image prune -f` + `docker builder prune -af`
на каждом деплое, потому что после каждого остаются образы старой версии.
Работающая версия и предыдущая сохраняются.
Ручная чистка нужна редко:

```bash
journalctl --vacuum-size=500M    # обрезать journal-логи (~2-3 GB)
apt-get clean                    # apt-кеш (~400 МБ)
docker builder prune -af         # весь build-cache (без volumes)
docker image prune -f            # dangling untagged образы
# НИКОГДА: docker system prune --volumes  (затрёт данные postgres)
```

Поскольку `deploy.yml` фильтруется по путям, серия правок в мобильном приложении, маркетинге или документации означает, что очистка на деплое не запускается вовсе; реально размер build-кэша ограничивает плановый **`.github/workflows/docker-gc.yml`** (`scripts/docker-gc.sh`, по воскресеньям в 01:00 UTC плюс `workflow_dispatch`) — ниже 70% заполнения диска он ничего не делает и шлёт алерт, только если после чистки диск всё ещё заполнен больше чем на 85%. Docker-демон общий с контейнерами других проектов, поэтому `docker volume prune` (с любым фильтром) и `docker image prune -a` запрещены. Ранбук: `docs/ops/disk-pressure.md`.

Чтобы понять, что занимает диск, не заходя по SSH вручную, запустите workflow
**Infra Diagnostics** (`.github/workflows/infra-diagnostics.yml`, ручной
`workflow_dispatch`). Он выполняет `scripts/infra-diagnostics.sh` по SSH и
печатает в лог `df -h`, `docker system df` и разбивку `du`.

### Остальные воркфлоу

| Воркфлоу | Когда запускается | Что делает |
|----------|-------------------|------------|
| `mobile-quality.yml`, `marketing-checks.yml` | При изменении своих файлов | Проверки мобильного приложения и публичного сайта |
| `mobile-build.yml`, `mobile-eas-build.yml` | Вручную | Сборка Android на раннере (с отправкой в Play по желанию) и на EAS |
| `growth-digest.yml` | По понедельникам в 07:00 UTC | Цифры по регистрациям и активности в ops-канал |
| `gsc-snapshot.yml` | По средам в 06:00 UTC | Показатели Search Console; алерт при резком падении |
| `reminders.yml` | Ежедневно в 07:30 UTC | Отправляет строки `docs/ops/reminders.tsv`, срок которых наступил |
| `wiki-audit.yml` | По понедельникам в 06:00 UTC | Проверка ссылок и актуальности wiki |
| `cancel-guides-audit.yml` | По понедельникам в 06:00 UTC | Проверяет инструкции по отмене подписок |
| `inbound-mail-audit.yml` | По понедельникам в 06:30 UTC и при изменении зависимостей | Аудит зависимостей почтового контейнера |

## Резервное копирование БД

Production-PostgreSQL резервируется каждую ночь и вне хоста. Раннер
бэкапа не касается live-данных и держит только **публичный** ключ шифрования,
поэтому даже полностью скомпрометированный CI не сможет прочитать прошлые
бэкапы.

### Ночной workflow

`.github/workflows/backup-db.yml` запускается по cron `0 2 * * *` (02:00 UTC),
а также вручную через `workflow_dispatch`. Выполняется на раннере GitHub Actions
(не на VPS) и делает:

1. SSH на VPS и `docker exec budget-db-prod pg_dump -Fc` (custom format) —
   см. `scripts/backup-db.sh`.
2. Sanity-проверка дампа: минимальный размер (10 КБ) и количество объектов по
   `pg_restore --list` (≥ 10). Подозрительный дамп валит run.
3. Шифрование через `age` (асимметричное) публичным ключом получателя — у
   раннера никогда нет приватного ключа.
4. Публикация зашифрованного архива как Release-ассета
   (`ai_budget-YYYY-MM-DD.dump.age`, тег `backup-YYYY-MM-DD`) в **приватном**
   репозитории бэкапов `BACKUP_REPO`.
5. Очистка старых бэкапов по схеме GFS (`scripts/prune-backups.sh`):
   **7 daily** + **4 weekly** (якоря по воскресеньям) + **6 monthly** (якоря на
   1-е число); всё остальное удаляется.
6. При сбое — алерт в ops-канал Telegram через
   `OPS_TELEGRAM_BOT_TOKEN` / `OPS_TELEGRAM_CHAT_ID`.

### Охват и RPO

- **RPO ≤ 24 ч** (худший случай = данные, записанные с момента последнего
  дампа в 02:00 UTC).
- **Redis НЕ резервируется** — это только кеш, он восстанавливается.
- **Изображения чеков хранятся в БД**, поэтому `pg_dump` уже включает их;
  отдельного бэкапа блобов нет.

### Ключ расшифровки (offline)

**Приватный** ключ `age` хранится offline у владельца (например, в менеджере
паролей). Его **нет** в CI, и это единственное, чем можно расшифровать любой
бэкап. Потеря ключа = потеря всех бэкапов. Полная процедура восстановления
(скачать → расшифровать → проверить в scratch-БД → восстановить в продакшен)
описана в [`docs/ops/restore-runbook.md`](../ops/restore-runbook.md).

### Необходимые GitHub Secrets

| Секрет | Назначение |
|--------|------------|
| `AGE_PUBLIC_KEY` | публичный ключ получателя `age1...`, которым шифрует раннер |
| `BACKUP_REPO` | `owner/repo` приватного репозитория бэкапов с Release-ассетами |
| `BACKUP_REPO_TOKEN` | PAT с правом `contents:write` на репо бэкапов (публикация + очистка) |
| `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY` | доступ к VPS для дампа (переиспользуются из deploy) |
| `OPS_TELEGRAM_BOT_TOKEN`, `OPS_TELEGRAM_CHAT_ID` | алерты о сбоях в ops-канал (общие с uptime, infra-watch и docker-gc) |

## Мониторинг и observability

### Health-эндпоинт

`GET /api/v1/health` (публичный, без auth):

```json
{
  "status": "ok",
  "db": "ok",
  "uptimeSeconds": 384,
  "timestamp": "2026-04-27T18:22:48.653Z"
}
```

Возвращает HTTP `503` с `status: "degraded"` и `db: "fail"`, если Postgres недоступен.
Используется:

- Docker `HEALTHCHECK` в `docker/Dockerfile.api` (требует HTTP 200).
- CI verify-step (ждёт до 120с после `force-recreate`).
- Внешний uptime-монитор (ниже).

Есть ещё две публичные проверки: `GET /api/v1/health/ai` (503, если OpenAI не настроен или не отвечает) и `GET /api/v1/health/telegram-bot` (503, если бот-ассистент не работает).

### Uptime-монитор

Основной сигнал о падении — UptimeRobot, он настроен вне репозитория (`docs/ops/uptimerobot.md`).
`.github/workflows/uptime-check.yml` — запасной. По расписанию он запускается каждые 5 минут, но
GitHub выполняет его гораздо реже:

1. Запрашивает публичные `/api/v1/health`, `/health/ai` и `/health/telegram-bot`
   с повторами, каждый в своём job.
2. При не-200 или транспортной ошибке шлёт сообщение в ops-канал Telegram
   через `OPS_TELEGRAM_BOT_TOKEN` / `OPS_TELEGRAM_CHAT_ID` (секреты GitHub
   Actions, НЕ в repo env).
3. Run помечается `failure` — красный в Actions UI.

### Наблюдение за инфраструктурой (диск + контейнеры)

`.github/workflows/infra-watch.yml` запускается каждые 30 минут:

1. Заходит по SSH на VPS и передаёт `scripts/infra-check.sh` через соединение
   (`ssh … 'bash -s' < scripts/infra-check.sh`), поэтому не зависит от того,
   прошёл ли деплой.
2. Скрипт проверяет занятость корневого диска `/` (алерт, если выше
   `DISK_THRESHOLD`, по умолчанию `85`%) и что каждый прод-контейнер
   (`budget-db-prod`, `budget-redis-prod`, `budget-api-prod`,
   `budget-admin-prod`) запущен и не `unhealthy`. Если почтовый контейнер
   включён, проверяется и он, и срок действия его TLS-сертификата.
3. При любой проблеме собранная сводка отправляется в Telegram (те же секреты,
   что у uptime-монитора). Новых секретов не требуется.

Дополняет uptime-монитор контролем заполнения диска и состоянием каждого
контейнера — того, что HTTP-проба не видит.

### Ротация логов

`docker-compose.prod.yml` задаёт драйвер логов `json-file` с
`max-size: "10m"` / `max-file: "3"` для всех постоянно работающих сервисов
(лимит ~30 МБ на контейнер), чтобы логи не переполнили диск. Лимит применяется
после того, как следующий `up -d` пересоздаст контейнеры. У контейнеров,
созданных вручную вне compose (веб-приложение, публичный сайт и общий nginx),
такого лимита нет.

### Восстановление после сбоя (Disaster recovery)

- `docs/ops/restore-runbook.md` — восстановление БД на работающем сервере.
- `docs/ops/disaster-recovery-runbook.md` — поднятие всего стека после полной
  потери VPS.

Обоим нужен **офлайн-приватный ключ `age`** (расшифровывает бэкапы). Для полного
поднятия дополнительно нужна **офлайн-копия `.env.production`** — секреты прода
существуют только на VPS, поэтому держите копию в менеджере паролей. Redis —
только кэш и намеренно **не** резервируется (заполняется заново сам).

### Sentry

`apps/api/src/instrument.ts` импортируется самой первой строкой в
`main.ts`, чтобы хуки встали до загрузки остальных модулей. Если
`SENTRY_DSN` задан, `@sentry/node` v8 инициализируется с:

- `tracesSampleRate: 0.1` в production, иначе `0`
- `release: process.env.GIT_SHA`, если задан (текущий деплой его не задаёт)
- фильтр `beforeSend`, который убирает из событий чувствительные данные
- Express-error-handler подключается после старта Nest через
  `Sentry.setupExpressErrorHandler(...)`

Без `SENTRY_DSN` SDK работает no-op и ничего не отправляет.

Чтобы проверить связь без редеплоя, отправь тестовое событие изнутри
работающего контейнера:

```bash
docker exec -e SENTRY_DSN="$DSN" budget-api-prod node -e \
  'const S=require("@sentry/node"); S.init({dsn:process.env.SENTRY_DSN}); S.captureException(new Error("boot test")); S.close(5000)'
```

## Параметры конфигурации

### Конфигурация бэкенда

| Переменная | Описание | По умолчанию |
|------------|----------|--------------|
| `DATABASE_URL` | Строка подключения PostgreSQL | обязательно |
| `REDIS_URL` | Строка подключения Redis | `redis://localhost:6379` |
| `JWT_SECRET` | Секрет для подписи access-токенов, промежуточного токена двухфакторного входа и ссылок отписки в письмах | обязательно |
| `JWT_REFRESH_SECRET` | Секрет для подписи refresh-токенов (срок жизни 30 дней, задан в коде) | обязательно |
| `JWT_EXPIRES_IN` | Время жизни access-токена | `7d` |
| `TOTP_ENC_KEY` | 32-байтный ключ (64 hex-символа или base64) для шифрования секретов двухфакторного входа; не задан или неверен — включение и проверка кодов отвечают `503`, работают только коды восстановления ([подробности](../wiki/features/two-factor-authentication.md)) | обязательно для двухфакторного входа |
| `GOOGLE_OAUTH_CLIENT_IDS` | Client ID Google OAuth через запятую, которые принимает `POST /auth/google` | обязательно для входа через Google |
| `ADMIN_EMAILS` | E-mail через запятую, которых `AdminGuard` пускает в `/admin/*` (и в namespace Socket.io админки) | обязательно для админ-панели |
| `APP_PUBLIC_URL` | Базовый URL гостевых ссылок (разделение чека, список покупок, группы) и ссылок отписки в письмах | `https://api.ai-budget.pl` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Исходящая почта; письма отправляются, только если заданы `SMTP_HOST` и `SMTP_USER` | порт `587` |
| `OPENAI_API_KEY` | API ключ OpenAI | обязательно |
| `PORT` | Порт сервера | `3000` |
| `CORS_ORIGIN` | Разрешённые источники. Прод: явный список через запятую, никогда `*` | `http://localhost:8081,http://localhost:3001` |
| `STRIPE_SECRET_KEY` | Ключ Stripe (apiVersion закреплён `2026-01-28.clover`) | обязательно для оплаты |
| `STRIPE_WEBHOOK_SECRET` | Проверяет `POST /webhooks/stripe` | обязательно для оплаты |
| `STRIPE_{PRO,BUSINESS}_{MONTHLY,YEARLY}_PRICE_ID_<CUR>` | Price id Stripe для тарифа, периода и валюты | обязательно для checkout |
| `STRIPE_REFERRAL_COUPON_ID` | Купон Stripe для реферальной награды; не задан — купон не выдаётся | опционально |
| `TELEGRAM_BOT_TOKEN` | Токен пользовательского бота-ассистента | опционально |
| `TELEGRAM_BOT_USERNAME` | Имя бота, показываемое вместе с кодом привязки | опционально |
| `TELEGRAM_WEBHOOK_URL` | Включает режим webhook (иначе long polling) | опционально |
| `TELEGRAM_WEBHOOK_SECRET` | Ожидаемый `X-Telegram-Bot-Api-Secret-Token`; не задан — случайный на процесс | опционально |
| `TELEGRAM_CHAT_ID` | Устаревшая, API её больше не читает | — |
| `OPS_TELEGRAM_BOT_TOKEN`, `OPS_TELEGRAM_CHAT_ID` | Ops-бот для системных алертов (без отката на бота-ассистента) | опционально |
| `OPS_PROJECT_NAME` | Префикс каждого ops-сообщения | опционально |
| `SUPPORT_TELEGRAM_BOT_TOKEN`, `SUPPORT_TELEGRAM_CHAT_ID` | Отдельный бот поддержки и личный чат разработчика для «Написать разработчику»; не заданы — пересылка пропускается | опционально |
| `SUPPORT_TELEGRAM_WEBHOOK_URL`, `SUPPORT_TELEGRAM_WEBHOOK_SECRET` | Публичный адрес API (без `/api/v1`) для вебхука бота поддержки и его `secret_token` (не задан — случайный на процесс) | вместе с ботом поддержки |
| `SUPPORT_DEVELOPER_LANGUAGE`, `SUPPORT_ADMIN_URL` | Язык, на котором читает разработчик; база ссылки в админку на карточке | `ru`, `https://admin.ai-budget.pl` |
| `WHATSAPP_ACCESS_TOKEN` | Access-токен Meta Cloud API (scope `whatsapp_business_messaging`) | опционально |
| `WHATSAPP_PHONE_NUMBER_ID` | ID номера телефона WhatsApp | опционально |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | ID бизнес-аккаунта WhatsApp; код его не читает | — |
| `WHATSAPP_VERIFY_TOKEN` | Токен верификации вебхука | опционально |
| `WHATSAPP_APP_SECRET` | HMAC-ключ для проверки подписи входящих вебхуков | опционально |
| `WHATSAPP_BUSINESS_PHONE_NUMBER` | Номер, показываемый как `wa.me` deep link в приложении | опционально |
| `WHATSAPP_API_VERSION` | Версия Meta Graph API | `v21.0` |
| `WHATSAPP_DIGEST_TEMPLATE` | Одобренный шаблон для еженедельного голосового дайджеста; не задан — WhatsApp не предлагается | опционально |
| `SLACK_BOT_TOKEN`, `SLACK_SIGNING_SECRET` | DM-бот Slack (без них ничего не делает); для аудио голосового дайджеста нужен scope `files:write` | опционально |
| `SLACK_APP_ID`, `SLACK_BOT_USER` | Код их не читает | — |
| `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `SLACK_OAUTH_REDIRECT_URL` | OAuth Slack для нескольких workspace | опционально |
| `SLACK_TOKEN_ENC_KEY` | 32-байтный ключ шифрования сохранённых токенов workspace | обязательно вместе с Slack OAuth |
| `RESTORE_CREDENTIAL_CERT_FINGERPRINTS` | SHA-256 отпечатки сертификатов подписи, которым разрешены учётные данные восстановления | обязательно для функции |
| `RESTORE_CREDENTIAL_RP_ID`, `RESTORE_CREDENTIAL_RP_NAME` | Relying party WebAuthn | `ai-budget.pl`, `AI Budget Assistant` |
| `GROUP_SHARE_BASE_URL` | База гостевых ссылок и QR общих групп; в проде короткая ссылка `https://ai-budget.pl` | `APP_PUBLIC_URL`, иначе `https://api.ai-budget.pl` |
| `PUBLIC_API_ENABLED` | Включает `/public/*`, OAuth, приложения разработчиков и подключённые приложения; всё, кроме `true`, — 404 | выкл. |
| `MCP_ENABLED` | MCP-эндпоинт для AI-ассистентов: читает данные, а меняет их, только если пользователь разрешил это на странице согласия; нужен ещё `PUBLIC_API_ENABLED=true` | выкл. |
| `MCP_RESOURCE_URL`, `OAUTH_ISSUER`, `OAUTH_AUTHORIZE_URL` | Идентификатор ресурса MCP, issuer OAuth, страница согласия | `https://api.ai-budget.pl/mcp`, `https://api.ai-budget.pl`, `https://app.ai-budget.pl/authorize` |
| `INBOUND_MAIL_ENABLED` | Электронные чеки пересылкой на e-mail; всё, кроме `true`, — маршруты отдают 404 | выкл. |
| `INBOUND_MAIL_DOMAIN` | Принимающий поддомен (`<token>@<domain>`) | `in.ai-budget.pl` |
| `INBOUND_MAIL_SHARED_SECRET` | `X-Inbound-Secret` SMTP-контейнера, не короче 32 символов | обязательно для функции |
| `INBOUND_MAIL_INTERNAL_CIDR` | TCP-адреса, допущенные к `/internal/inbound-mail/*` | RFC1918 |
| `INBOUND_MAIL_HOSTNAME`, `INBOUND_MAIL_CONTAINER` | Хост SMTP-баннера; запускает ли `deploy.sh` профиль `inbound-mail` (API их не читает) | `mail-in.ai-budget.pl`, `false` |
| `LEAFLET_PAGES_FREE`, `LEAFLET_PAGES_PRO`, `LEAFLET_PAGES_BUSINESS` | Месячный бюджет страниц промо-газеток по тарифам | `20`, `200`, `500` |
| `LEAFLET_ADMIN_MAX_PAGES`, `LEAFLET_ADMIN_MAX_MB` | Ограничения загрузки газеток в админке | `60`, `50` |
| `COMMUNITY_PROMOS_ENABLED`, `COMMUNITY_PROMO_K`, `COMMUNITY_PROMO_MIN_TRUSTED` | Промо от сообщества и порог их подтверждения | выкл., `3`, `2` |
| `TWELVE_DATA_API_KEY` | Рыночные данные для инвестиций | опционально |
| `AI_CATEGORIZE_MAX_PER_DAY` | Суточное число проходов модели для категоризации без категории на аккаунт | `5` |
| `AI_IMPORT_MAX_PDF_PAGES`, `AI_IMPORT_MAX_INFERENCES_PER_DAY` | Лимиты AI-импорта выписок | `20`, `20` |
| `AI_SPLIT_MAX_INFERENCES_PER_DAY` | Суточное число классификаций авторазбивки чека на аккаунт | `20` |
| `COMMUNITY_PRICE_SALT` | Карта цен сообщества: соль анонимного ключа участника, не короче 32 символов; не задана или короче — цены не передаются | выкл. |
| `COMMUNITY_PRICE_READ_ENABLED`, `COMMUNITY_CORRELATION_ENABLED` | Карта цен сообщества: чтение возвращает данные, только когда обе равны `true`; вторая ещё и объединяет подозрительно похожих участников | выкл. |
| `COMMUNITY_PRICE_K` | Карта цен сообщества: минимум разных участников за показанной ценой | `5` |
| `COMMUNITY_MIN_OCR_CONFIDENCE_PCT` | Карта цен сообщества: минимальная уверенность распознавания чека (%), при которой его цены передаются | `80` |
| остальные `COMMUNITY_*` | Карта цен сообщества: пороги возраста аккаунта, устойчивости и объединения | см. `.env.example` |
| `CHILD_STATEMENT_MAX_RECEIPTS`, `CHILD_STATEMENT_MAX_RECEIPT_BYTES`, `CHILD_STATEMENT_MAX_RECEIPT_IMAGE_BYTES` | PDF-выписка по ребёнку: число приложенных чеков, их общий размер, размер одного изображения | `150`, 40 МБ, 3 МБ |
| `RECEIPT_CHECK_*` | Настройка проверки цен по чеку; алерты пишутся только при `RECEIPT_CHECK_ALERTS_ENABLED=true` | см. `.env.example` |
| `SHOPPING_REMINDER_MIN_GAP_DAYS` | Минимум дней между push-уведомлениями о покупках; `0` снимает ограничение | `2` |
| `SENTRY_DSN` | DSN Sentry; без него SDK работает no-op | опционально |
| `SHIELD_MIN_MONTHLY_RISE_PCT` | Inflation Shield: минимальный прогнозный рост цены в месяц (%) для рекомендации товара | `5` |
| `SHIELD_MIN_CADENCE_DAYS` | Inflation Shield: минимальная периодичность покупки (дней), при которой товар считается пригодным для запаса впрок | `14` |
| `SHIELD_MAX_STOCK_WEEKS` | Inflation Shield: ограничение горизонта закупки впрок (недель), используемое при расчёте рекомендованного количества | `8` |
| `SHIELD_MAX_UNITS` | Inflation Shield: жёсткий предел рекомендованного количества для закупки впрок на один товар | `12` |
| `SHIELD_MIN_POINTS` | Inflation Shield: минимальное число ценовых точек, необходимое перед прогнозированием товара | `3` |
| `SHIELD_FORECAST_LOOKBACK_WEEKS` | Inflation Shield: окно регрессии (недель) для прогноза ценового тренда товара | `12` |
| `SHIELD_MIN_SPAN_DAYS` | Inflation Shield: минимальный временной охват (дней) окна ретроспективы, при котором прогнозу можно доверять | `14` |
| `SHIELD_HORIZON_WEEKS` | Inflation Shield: горизонт прогноза (недель) | `4` |

Все переменные `SHIELD_*` опциональны и переопределяют `SHIELD_DEFAULTS` (`apps/api/src/modules/insights/inflation-shield.util.ts`) — задавайте их только при настройке движка Inflation Shield.

### Конфигурация мобильного приложения

| Переменная | Описание | По умолчанию |
|------------|----------|--------------|
| `EXPO_PUBLIC_API_URL` | URL бэкенда API (включая `/api/v1`) | `http://localhost:3000/api/v1` |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Client Google OAuth для входа (веб и Android через relay) | обязательно для входа через Google |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Client ID по платформам; текущий код их не читает | — |
| `EXPO_PUBLIC_BUILD_SHA` | SHA коммита git, отображаемый на экране «О приложении» как `<версия>+<sha из 7 символов>` вместо голого номера версии. `web-deploy.yml` устанавливает его в `github.sha` для веб-сборки; локальная сборка обычно оставляет его незаданным, а нативные сборки не задают его никогда | опционально |

### Конфигурация Expo приложения

Идентификаторы приложения заданы в `apps/mobile/app.json` (фрагмент):

```json
{
  "expo": {
    "name": "AI Budget Assistant",
    "slug": "ai-budget-assistant",
    "scheme": "budget",
    "ios": {
      "bundleIdentifier": "com.budget.assistant"
    },
    "android": {
      "package": "com.budget.assistant"
    }
  }
}
```

Android-проект хранится в репозитории, поэтому изменение версии, имени или раздела `android` нужно вручную повторить в `apps/mobile/android`.

## Устранение неполадок

### Частые проблемы

#### Ошибка подключения к базе данных

```
Error: P1001: Can't reach database server
```

**Решение**: Убедитесь, что PostgreSQL запущен и `DATABASE_URL` указан правильно.

```bash
# Проверить статус PostgreSQL
sudo systemctl status postgresql

# Запустить PostgreSQL
sudo systemctl start postgresql
```

#### Prisma клиент не найден

```
Error: @prisma/client did not initialize yet
```

**Решение**: Перегенерируйте Prisma клиент.

```bash
cd apps/api
npm run db:generate
```

#### Проблемы с кэшем Metro Bundler

```
Error: Unable to resolve module
```

**Решение**: Очистите кэш Metro.

```bash
cd apps/mobile
npx expo start --clear
```

#### Ошибка сборки iOS

```
Error: Command PhaseScriptExecution failed
```

**Решение**: Очистите derived data и переустановите pods.

```bash
cd apps/mobile/ios
rm -rf ~/Library/Developer/Xcode/DerivedData
pod deintegrate
pod install
```

#### Ошибка сборки Android

```
Error: Could not find com.android.tools.build:gradle
```

**Решение**: Синхронизируйте Gradle и очистите кэш.

```bash
cd apps/mobile/android
./gradlew clean
./gradlew --refresh-dependencies
```

### Получение помощи

- Проверьте [GitHub Issues](https://github.com/micode-ai/ai-budget-assistant/issues)
- Изучите [Документацию API](./API.md)
- Смотрите [Архитектуру](./ARCHITECTURE.md) для понимания дизайна системы

## Справочник скриптов

### Корневой пакет

| Скрипт | Описание |
|--------|----------|
| `npm run dev` | Запустить все сервисы в режиме разработки |
| `npm run dev:web` | Запустить мобильное приложение в браузере (Expo web) |
| `npm run build` | Собрать все пакеты |
| `npm test` | Запустить все тесты |
| `npm run lint` | Линтинг всех пакетов |
| `npm run typecheck` | Проверка типов во всех пакетах |
| `npm run format` | Форматирование Prettier |
| `npm run generate:help` | Перегенерировать `apps/mobile/src/help/content.ts` из `user_docs/` (руками этот файл не правится) |
| `npm run clean` | Очистить артефакты сборки и удалить корневой `node_modules` |

Проверки документации (Python, без модели): `python scripts/wiki-lint.py` и `python scripts/wiki-staleness.py` — те же проверки, что еженедельно запускает `wiki-audit.yml`.

### API пакет

| Скрипт | Описание |
|--------|----------|
| `npm run dev` | Запустить с hot reload |
| `npm run build` | Собрать для продакшена |
| `npm run start:prod` | Запустить продакшен сборку |
| `npm test` | Запустить юнит-тесты |
| `npm run test:watch` / `npm run test:cov` | Режим наблюдения / покрытие |
| `npm run test:e2e` | Запустить E2E тесты |
| `npm run typecheck` / `npm run lint` / `npm run lint:check` | Проверка типов / линтинг с автоисправлением / только линтинг |
| `npm run db:generate` / `db:migrate` / `db:push` / `db:seed` | Prisma generate / migrate dev / db push / seed |
| `npm run db:studio` | Открыть Prisma Studio |

### Мобильный пакет

| Скрипт | Описание |
|--------|----------|
| `npm run dev` | Запустить Expo сервер |
| `npm run ios` | Запустить на iOS |
| `npm run android` | Запустить на Android |
| `npm run web` | Запустить в браузере |
| `npm run build:ios` | Собрать iOS приложение |
| `npm run build:android` | Собрать Android приложение |
| `npm run typecheck` / `npm run lint` / `npm test` | Проверка типов / линтинг / Jest |

### Пакет админ-панели

| Скрипт | Описание |
|--------|----------|
| `npm run dev` | Запустить панель на порту 3001 |
| `npm run build` / `npm start` | Продакшен-сборка / запуск |
| `npm run typecheck` / `npm run lint` | Проверка типов / линтинг |

### Пакет inbound-mail

| Скрипт | Описание |
|--------|----------|
| `npm run build` / `npm start` | Собрать / запустить SMTP-приёмник (нужен Node.js 22+) |
| `npm run typecheck` / `npm run lint` / `npm test` | Проверка типов / линтинг / Jest |
| `npm run audit` | Аудит зависимостей |
