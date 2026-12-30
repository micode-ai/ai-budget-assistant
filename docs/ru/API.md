# Справочник API

Последнее обновление: 2026-12-29

Базовый URL: `/api/v1`

Несколько маршрутов обслуживаются **без** префикса `/api/v1`, потому что их URL зарегистрирован у третьей стороны или передаётся людям вне приложения. Авторитетный список — `GLOBAL_PREFIX_EXCLUDED_ROUTES` в `apps/api/src/global-prefix-exclusions.ts`: вебхуки Stripe, Telegram, бота поддержки, WhatsApp и Slack (`/webhooks/stripe`, `/telegram/webhook`, `/support-telegram/webhook`, `/whatsapp/webhook`, `/slack/events`, `/slack/interactivity`), установка Slack (`/slack/install`, `/slack/oauth/callback`), три поддерева гостевых страниц, покрытых шаблонами, — `/s/...` (гостевые ссылки разделения чека), `/sl/...` (гостевые ссылки списка покупок) и `/g/...` (гостевые страницы общих групп), — а также платформа публичного API: `/public/...` (`/public/v1/*`, `/public/docs/*`), `/oauth/token`, `/oauth/revoke`, `/oauth/register`, `/mcp` и три документа `/.well-known/oauth-*`.

Обозначения гардов ниже: **JWT** = `JwtAuthGuard`; **контекст аккаунта** = `AccountContextGuard` (нужен `X-Account-Id`); **закрыто для viewer** = `ViewerBlockGuard` (403 для роли `viewer`); **Pro** = `SubscriptionTierGuard` + `@RequireTier('pro')` (403 с `code: "TIER_REQUIRED"`); **с учётом AI** = `AiUsageGuard` + `@TrackAiUsage(feature, cost)` (списывается из месячной квоты AI-запросов).

Все эндпоинты, кроме аутентификации, требуют валидный JWT токен в заголовке Authorization:
```
Authorization: Bearer <access_token>
```

## Контекст аккаунта

Большинство эндпоинтов (расходы, бюджеты, категории, кошелёк, аналитика, инсайты, синхронизация) требуют контекст аккаунта. Передайте идентификатор аккаунта в заголовке:
```
X-Account-Id: <account-uuid>
```

`AccountContextGuard` проверяет, что аутентифицированный пользователь является участником указанного аккаунта, и устанавливает `accountId`, `accountRole` и `monthAnchorDay` в объекте запроса. Без заголовка берётся аккаунт пользователя по умолчанию; если он удалён или в архиве — другой действующий аккаунт этого пользователя.

Ошибки — `403`: нет членства, `code: "ACCOUNT_DELETED"` для удалённого аккаунта и `code: "ACCOUNT_ARCHIVED"` для любого запроса, кроме чтения, к архивному аккаунту.

**Роли аккаунта:**
| Роль | Разрешения |
|------|------------|
| `owner` | Полный доступ, управление участниками и приглашениями |
| `editor` | Создание, чтение, обновление и удаление расходов/бюджетов/категорий |
| `viewer` | Доступ только для чтения |

---

## Аутентификация

### Регистрация пользователя

```http
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "Иван Иванов"
}
```

Необязательные поля: `currencyCode`, `timezone`, `language`, `referralCode` (`^[A-Z0-9]{4,10}$`) и `acquisition` (`{ src?, loc?, lang?, plan?, referrerRaw? }` — атрибуция первого касания, которую собирают веб и лендинг, см. `docs/wiki/features/acquisition-tracking.md`). `name` — от 2 до 100 символов; требования к паролю — в разделе **Сброс пароля**. Вместе с пользователем создаётся личный аккаунт по умолчанию. `409`, если e-mail занят; `400`, если у его домена нет почтового сервера.

**Ответ** `201 Created`
```json
{
  "accessToken": "",
  "refreshToken": "",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "Иван Иванов",
    "currencyCode": "RUB",
    "defaultAccountId": "uuid",
    "isVerified": false,
    "themeMode": "system",
    "accentColor": null,
    "paymentMethod": null,
    "paymentHandle": null
  },
  "accounts": []
}
```

Новый пользователь не подтверждён: оба токена — пустые строки, а `accounts` пуст, пока 6-значный код из письма при регистрации не подтверждён через **Подтверждение e-mail** ниже — оно и возвращает настоящие токены.

### Вход в систему

```http
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

**Ответ** `200 OK`
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "uuid",
    "email": "user@example.com",
    "name": "Иван Иванов",
    "currencyCode": "RUB",
    "defaultAccountId": "uuid",
    "isVerified": true,
    "themeMode": "system",
    "accentColor": null,
    "paymentMethod": null,
    "paymentHandle": null
  },
  "accounts": [ { "id": "uuid", "name": "Personal", "type": "personal", "myRole": "owner" } ]
}
```

Неподтверждённый пользователь получает `200` с пустыми токенами и `isVerified: false` (приложение переводит его на экран подтверждения). Деактивированный аккаунт, неверный пароль и аккаунт только через Google (без пароля — «Use Google sign-in for this account») — `401`. Access-токен живёт `JWT_EXPIRES_IN` (по умолчанию `7d`), refresh-токен — 30 дней.

Если включён вход с двухфакторной проверкой, верный пароль возвращает `200` с `{ "twoFactorRequired": true, "challengeToken": "..." }` без токенов; вход завершает `POST /auth/login/2fa` (см. **Двухфакторная аутентификация** ниже).

**Ограничение частоты:** 10 попыток на e-mail и 50 на IP-адрес за 15 минут, затем `429`.

### Обновление токена

```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Ответ** `200 OK`
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Скользящая сессия**: каждое обновление возвращает **новый** refresh-токен вместе с новым access-токеном, и клиенты его сохраняют, поэтому пользователь, активный хотя бы раз за время жизни refresh-токена (30 дней), никогда не вынужден входить заново. Токены — stateless JWT, поэтому предыдущий refresh-токен остаётся действительным до своего срока. Отзываются они все сразу: в каждом записана `tokenVersion` пользователя, и её повышают сброс и смена пароля, смена e-mail, включение и выключение двухфакторной проверки, вход по резервному коду и **Выход на других устройствах** — после этого все ранее выданные access- и refresh-токены отклоняются. Заодно обновляется отметка последней активности пользователя. `401` — для недействительного токена или неактивного пользователя.

### Восстановление пароля

Запрос кода для сброса пароля. Всегда возвращает 200, независимо от того, существует ли email (предотвращение перебора email-адресов).

```http
POST /auth/forgot-password
Content-Type: application/json

{
  "email": "user@example.com"
}
```

**Ответ** `200 OK`
```json
{
  "message": "If this email is registered, a reset code has been sent"
}
```

Код действует 30 минут.

**Ограничение частоты:** 3 запроса на email за 15 минут. Возвращает `429 Too Many Requests` при превышении.

### Сброс пароля

Проверка 6-значного кода и установка нового пароля. Все сессии пользователя завершаются; войдите заново с новым паролем.

```http
POST /auth/reset-password
Content-Type: application/json

{
  "email": "user@example.com",
  "code": "123456",
  "newPassword": "NewSecurePass1"
}
```

**Ответ** `200 OK`
```json
{
  "message": "Password reset successfully"
}
```

**Ошибки:**
- `400 Bad Request` — Неверный или просроченный код
- `429 Too Many Requests` — Максимум 5 попыток проверки на email за 15 минут

**Требования к паролю:** Минимум 8 символов, хотя бы одна заглавная буква, одна строчная буква и одна цифра.

### Подтверждение e-mail

```http
POST /auth/verify-email
Content-Type: application/json

{ "email": "user@example.com", "code": "123456" }
```

Подтверждает 6-значный код, отправленный при регистрации, и возвращает полноценную сессию, чтобы пользователь продолжил без повторного входа.

**Ответ** `200 OK` — `{ "message": "Email verified successfully", "accessToken": "...", "refreshToken": "...", "user": { ... }, "accounts": [ ... ] }` (тот же блок `user`, что и при входе). Код действует 24 часа. `400` — для неверного или просроченного кода, `429` — после 10 попыток на e-mail за 15 минут.

### Повторная отправка кода подтверждения

```http
POST /auth/resend-verification
Content-Type: application/json

{ "email": "user@example.com" }
```

**Ответ** `200 OK` — всегда `{ "message": "If this email is unverified, a new code has been sent" }`, зарегистрирован адрес или нет. Не более 3 запросов на адрес за 15 минут, затем `429` — в том числе для незарегистрированного адреса.

### Вход через Google

```http
POST /auth/google
Content-Type: application/json

{
  "idToken": "<Google ID token>",
  "language": "pl",
  "currencyCode": "PLN",
  "referralCode": "ABCD12",
  "acquisition": { "src": "landing", "lang": "pl" }
}
```

Публичный. Клиент получает Google **ID token** (мобильное приложение и веб — через `expo-auth-session`), сервер его проверяет (`GoogleTokenVerifier`, audiences из `GOOGLE_OAUTH_CLIENT_IDS`, обязателен `email_verified`). Порядок: по `googleId` → автопривязка по подтверждённому e-mail (деактивированный аккаунт отклоняется, а не привязывается; аккаунт с неподтверждённым e-mail становится подтверждённым и теряет пароль) → иначе новый подтверждённый пользователь без пароля и аккаунт по умолчанию. Обязателен только `idToken`. Подробности: `docs/wiki/auth.md`.

**Ответ** `200 OK` — та же форма, что и при входе. Второй фактор при входе через Google не запрашивается.

### Смена e-mail

Оба шага защищены JWT.

```http
POST /auth/change-email/request
Authorization: Bearer <token>
Content-Type: application/json

{ "newEmail": "new@example.com", "currentPassword": "securePassword123" }
```

Отправляет 6-значный код на новый адрес. **Ответ** `200 OK` — `{ "message": "Verification code sent to new email address" }`. Код действует 30 минут. `400` — для неверного пароля, того же адреса или аккаунта только через Google (без пароля), `409` — если новый адрес занят, `429` — после 3 запросов за 15 минут.

```http
POST /auth/change-email/confirm
Authorization: Bearer <token>
Content-Type: application/json

{ "code": "123456" }
```

**Ответ** `200 OK` — `{ "message": "Email changed successfully", "accessToken": "...", "refreshToken": "..." }` (новые токены для этого устройства; остальные сессии завершаются). `400` — для неверного или просроченного кода, `429` — после 5 попыток за 15 минут.

### Смена пароля

```http
POST /auth/change-password
Authorization: Bearer <token>
Content-Type: application/json

{ "currentPassword": "securePassword123", "newPassword": "NewSecurePass1", "code": "123456" }
```

`code` (код из приложения-аутентификатора или резервный) нужен, только если включена двухфакторная проверка. Завершает все остальные сессии и отправляет пользователю уведомление по e-mail.

**Ответ** `200 OK` — `{ "accessToken": "...", "refreshToken": "..." }`, новая пара для этого устройства.

Неверные данные — это `400`, а не `401`, с полем `code`: `CHANGE_PASSWORD_WRONG`, `CHANGE_PASSWORD_SAME`, `CHANGE_PASSWORD_NO_PASSWORD` (аккаунт только через Google), `CHANGE_PASSWORD_CODE_REQUIRED` или `TWO_FACTOR_INVALID_CODE`. `429` — после 5 попыток за 15 минут.

### Выход на других устройствах

```http
POST /auth/logout-all
Authorization: Bearer <token>
```

Отклоняет все ранее выданные токены и удаляет учётные данные восстановления. Подключённые приложения и привязки ботов остаются. `429` — после 5 вызовов за 15 минут.

**Ответ** `200 OK` — `{ "message": "Signed out of all other devices", "accessToken": "...", "refreshToken": "..." }`, новая пара для этого устройства.

### Двухфакторная аутентификация

Коды из приложения-аутентификатора (TOTP) как второй шаг входа по паролю. `code` принимает 6-значный код или — везде, кроме `enable` — одноразовый резервный код. Для настройки на сервере нужен `TOTP_ENC_KEY`. Подробности: `docs/wiki/features/two-factor-authentication.md`.

| Метод | Путь | Тело | Ответ `200 OK` |
|-------|------|------|----------------|
| `GET` | `/auth/2fa` | — | `{ "enabled", "available", "hasPassword", "recoveryCodesLeft" }` (`available` равно `false`, если на сервере нет ключа) |
| `POST` | `/auth/2fa/setup` | `{ "password" }` | `{ "secret", "otpauthUri" }`; двухфакторная проверка остаётся выключенной до `enable` |
| `POST` | `/auth/2fa/enable` | `{ "code" }` | `{ "recoveryCodes": [...], "accessToken", "refreshToken" }`; резервные коды показываются только один раз |
| `POST` | `/auth/2fa/disable` | `{ "code" }` | `{ "accessToken", "refreshToken" }` |
| `POST` | `/auth/login/2fa` | `{ "challengeToken", "code" }` | Та же форма, что и при входе, плюс `recoveryCodeUsed` и `recoveryCodesLeft` |

Все маршруты защищены JWT, кроме публичного `POST /auth/login/2fa`: `challengeToken` выдаёт вход по паролю, живёт он 5 минут. `enable`, `disable` и вход по резервному коду завершают все остальные сессии.

**Ошибки** содержат `code`: `TWO_FACTOR_NO_PASSWORD`, `TWO_FACTOR_WRONG_PASSWORD`, `TWO_FACTOR_NOT_PENDING`, `TWO_FACTOR_NOT_ENABLED` и `TWO_FACTOR_INVALID_CODE` (`400`; последняя на `/auth/login/2fa` — `401`), `TWO_FACTOR_CHALLENGE_EXPIRED` (`401`), `TWO_FACTOR_ALREADY_ENABLED` (`409`), `TWO_FACTOR_UNAVAILABLE` (`503`). `429` — после 5 неверных кодов за 15 минут или 30 за сутки, а также после 5 попыток ввода пароля в `setup` за 15 минут.

### Учётные данные восстановления (восстановление сессии на Android)

WebAuthn-учётные данные, благодаря которым сессия переживает перенос на новое Android-устройство (требование Google Play). Регистрация защищена JWT; церемония входа публичная, потому что у восстановленного устройства ещё нет токена. `503`, если relying party не настроен. Подробности: `docs/wiki/features/restore-credentials.md`.

```http
GET /auth/restore/register/options
Authorization: Bearer <token>
```
Возвращает WebAuthn `PublicKeyCredentialCreationOptionsJSON` (из `@simplewebauthn/server`).

```http
POST /auth/restore/register
Authorization: Bearer <token>
Content-Type: application/json

{ "response": { /* RegistrationResponseJSON */ } }
```
**Ответ** `201 Created` — `{ "ok": true }`. `401`, если регистрация не начата или проверка не прошла.

```http
DELETE /auth/restore
Authorization: Bearer <token>
```
Удаляет учётные данные восстановления пользователя (очистка при выходе; работает даже при ненастроенном relying party).

```http
GET /auth/restore/options
```
Публичный, ограничение 20 запросов/мин с IP. Возвращает `PublicKeyCredentialRequestOptionsJSON`.

```http
POST /auth/restore
Content-Type: application/json

{ "response": { /* AuthenticationResponseJSON */ } }
```
Публичный, ограничение 10 запросов/мин с IP. **Ответ** `201 Created` — та же форма, что и при входе. `401` — для неизвестного/просроченного challenge, неизвестных учётных данных, непрошедшей проверки подписи или деактивированного/неподтверждённого пользователя.

---

## Пользователи

### Получить текущего пользователя

```http
GET /users/me
Authorization: Bearer <token>
```

**Ответ** `200 OK`
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "name": "Иван Иванов",
  "currencyCode": "RUB",
  "timezone": "UTC",
  "aiResponseMode": "balanced",
  "aiModel": "balanced",
  "contributeCommunityPrices": false,
  "themeMode": "system",
  "accentColor": null,
  "paymentMethod": null,
  "paymentHandle": null,
  "paymentMethods": [
    { "method": "revolut", "handle": "johndoe" },
    { "method": "blik", "handle": "+48123456789" }
  ],
  "inflationCountry": null,
  "leafletConsentNoticeAt": null,
  "createdAt": "2024-01-01T00:00:00.000Z",
  "isAdmin": false
}
```

`paymentMethods` — упорядоченный (по `sortOrder`) список способов оплаты, которые гостевая ссылка [разделения чека](#разделение-чека) предлагает другу; пустой массив, если пользователь ничего не настроил. О том, как этот список записывается, см. **Заменить способы оплаты** ниже. `paymentMethod`/`paymentHandle` — прежняя одиночная пара. `leafletConsentNoticeAt` — когда пользователь увидел уведомление о рекламных листовках.

### Обновить профиль

```http
PATCH /users/me
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Иван Петров",
  "currencyCode": "EUR",
  "timezone": "Europe/Moscow",
  "language": "ru",
  "themeMode": "dark",
  "accentColor": "#FF8A00",
  "contributeCommunityPrices": true,
  "inflationCountry": "PL"
}
```

Все поля необязательны: `name`, `currencyCode`, `timezone`, `language`, `contributeCommunityPrices`, `themeMode` (`light`, `dark`, `system`), `accentColor` (`#RRGGBB`, `null` сбрасывает), `paymentMethod`/`paymentHandle` (устаревшая одиночная пара — лучше **Заменить способы оплаты**), `inflationCountry` (страна для [реальной зарплаты](#реальная-зарплата), `null` — определить по часовому поясу), `leafletConsentNoticeAt` (только строка `"now"`; время ставит сервер — и так же при `contributeCommunityPrices: true`). Недопустимое значение — `400`; любой другой ключ игнорируется. Переключателей уведомлений здесь **нет** — они в `PATCH /users/me/notification-preferences` (см. [Оповещения об аномалиях](#оповещения-об-аномалиях)).

**Ответ** `200 OK` — обновлённый профиль: поля выше плюс `id` и `email`, без `language`.

### Обновить стиль ответов ИИ

```http
PATCH /users/me/ai-response-mode
Authorization: Bearer <token>
Content-Type: application/json

{
  "mode": "balanced"
}
```

**Значения mode**: `simple`, `balanced`, `expert`

**Ответ** `200 OK`
```json
{ "success": true, "mode": "balanced" }
```

### Обновить модель ИИ

```http
PATCH /users/me/ai-model
Authorization: Bearer <token>
Content-Type: application/json

{
  "model": "fast"
}
```

**Значения model**: `fast`, `balanced`, `quality`

| Значение | Модель OpenAI | Max токенов | Множитель стоимости |
|----------|--------------|------------|---------------------|
| `fast` | `gpt-6-luna` | 1500 | ×0.75 |
| `balanced` | `gpt-6-luna` | 2000 | ×1.0 |
| `quality` | `gpt-6-sol` | 3000 | ×1.5 |

**Ответ** `200 OK`
```json
{ "success": true, "model": "fast" }
```

### Заменить способы оплаты

```http
PUT /users/me/payment-methods
Authorization: Bearer <token>
Content-Type: application/json

{
  "paymentMethods": [
    { "method": "revolut", "handle": "johndoe" },
    { "method": "blik", "handle": "+48123456789" }
  ]
}
```

Заменяет весь список способов оплаты вызывающего пользователя одним атомарным вызовом — не более 5 записей, по одной на каждый `method` (`blik`, `revolut`, `paypal`, `cash`, `other`; повтор одного и того же метода в массиве отклоняется с `400`), каждый `handle` проверяется тем же форматом, что и настройки оплаты в кошельке группового путешествия. Пустой массив допустим и очищает список. Также в той же транзакции очищает устаревшую пару `paymentMethod`/`paymentHandle` на пользователе — так что значение, заданное до появления этого эндпоинта, уже не может всплыть снова после того, как список был сохранён (даже сохранён пустым).

Именно это в первую очередь резолвит гостевая ссылка [разделения чека](#разделение-чека) в момент, когда гость открывает её, решая, какие кнопки оплаты показать — так что изменение здесь чинит и уже отправленные ссылки.

**Ответ** `200 OK`
```json
{
  "paymentMethods": [
    { "method": "revolut", "handle": "johndoe" },
    { "method": "blik", "handle": "+48123456789" }
  ]
}
```

### Обновить push-токен

```http
PATCH /users/me/push-token
Authorization: Bearer <token>
Content-Type: application/json

{ "pushToken": "ExponentPushToken[...]" }
```

`null` очищает токен. **Ответ** `200 OK` — `{ "success": true }`.

### Записать источник привлечения

```http
PATCH /users/me/acquisition
Authorization: Bearer <token>
Content-Type: application/json

{ "src": "referral", "loc": "hero", "lang": "pl", "plan": "pro", "referrerRaw": "https://..." }
```

Атрибуция первого касания для пользователя, у которого её ещё нет (все поля необязательны). Если источник уже записан, следующие вызовы ничего не меняют. **Ответ** `204 No Content`. См. `docs/wiki/features/acquisition-tracking.md`.

### Поиск пользователей

```http
GET /users/search?q=anna
Authorization: Bearer <token>
```

Ищет активных пользователей (кроме самого вызывающего) по подстроке имени или e-mail без учёта регистра — чтобы пригласить их в аккаунт. Запрос короче 2 символов возвращает `[]`. Ограничение 20 запросов/мин.

**Ответ** `200 OK` — до 20 строк `{ "id", "name", "email" }`. См. `docs/wiki/features/invite-by-search.md`.

### Настройки голосового дайджеста

Еженедельный голосовой дайджест — короткая озвученная сводка недели, отправляемая в привязанный бот (Telegram, WhatsApp или Slack). На уровне пользователя: `X-Account-Id` **не** нужен. Подробности: `docs/wiki/features/voice-digest.md`.

```http
GET /users/me/voice-digest
Authorization: Bearer <token>
```

**Ответ** `200 OK` — `VoiceDigestSettings` (`packages/shared-types/src/dto/voice-digest.ts`):
```json
{
  "enabled": true,
  "day": 0,
  "hour": 19,
  "channel": "telegram",
  "availableChannels": ["telegram", "slack"],
  "whatsappAvailable": false
}
```

`day` — 0 = воскресенье … 6 = суббота, `hour` — 0–23, оба в часовом поясе пользователя. `availableChannels` перечисляет только привязанные боты; `channel` равен `null`, если сохранённый канал больше не привязан. `whatsappAvailable` равен `false`, пока WhatsApp не привязан **и** не задан `WHATSAPP_DIGEST_TEMPLATE`.

```http
PATCH /users/me/voice-digest
Authorization: Bearer <token>
Content-Type: application/json

{ "enabled": true, "day": 5, "hour": 18, "channel": "slack" }
```

Все поля необязательны. `400` — если `channel` не привязан, если выбран WhatsApp до настройки шаблона или если включение невозможно из-за отсутствия канала доставки (без `channel` выбирается первый привязанный канал, способный доставить дайджест). **Ответ** `200 OK` — обновлённые настройки.

### Выгрузить все мои данные

```http
GET /users/me/export?includeReceipts=true
Authorization: Bearer <token>
```

Один ZIP со всем, что сервер хранит о пользователе, по всем его аккаунтам; `X-Account-Id` не нужен. Внутри `README.txt`, `profile.json`, `user-data.json`, `transactions.csv` и `accounts/<name>_<id>/backup.json` для каждого аккаунта. Аккаунты, которыми пользователь владеет, выгружаются целиком, остальные — только с его собственными записями. `includeReceipts=true` добавляет изображения чеков и вложенные файлы, до 100 МБ; если они не поместились, в архиве будет `export-incomplete.txt`. Подробности: `docs/wiki/features/data-export.md`.

**Ответ** `200 OK` — `application/zip`, отдаётся потоком как `ai-budget-export_<date>.zip`. `429` с `code: "EXPORT_BUSY"`, пока идёт другая выгрузка, или `"EXPORT_RATE_LIMITED"` после 5 выгрузок за час.

### Удалить аккаунт пользователя

```http
DELETE /users/me
Authorization: Bearer <token>
```

Деактивирует пользователя; все его токены перестают работать. Аккаунты и их данные сохраняются. Общие группы, которыми он владел, переходят другому участнику, а его переписка с поддержкой удаляется. **Ответ** `200 OK` — `{ "success": true }`.

---

## Уведомления

История уведомлений пользователя: отправленные ему push-уведомления по всем его аккаунтам. Только JWT — `X-Account-Id` не нужен, отмечать прочитанным может и viewer. Подробности: `docs/wiki/features/notification-history.md`.

### Список уведомлений

```http
GET /notifications
Authorization: Bearer <token>
```

**Ответ** `200 OK` — `UserNotificationListResponse` (`packages/shared-types/src/entities/notification.ts`):
```json
{
  "items": [
    {
      "id": "uuid",
      "type": "budget_alert",
      "title": "Оповещение о бюджете",
      "body": "Еда: израсходовано 80% лимита",
      "data": { "type": "budget_alert", "budgetId": "uuid" },
      "accountId": "uuid",
      "readAt": null,
      "createdAt": "2024-01-15T12:35:00.000Z"
    }
  ],
  "unreadCount": 1
}
```

Последние 100 записей за 60 дней. `type` и `accountId` могут быть `null`; `data` определяет, куда ведёт нажатие. Записи об аккаунте или общей группе, к которым у пользователя больше нет доступа, и о чужом личном расходе не показываются. Напоминания о записи трат, оповещения об аномалиях и приглашения в аккаунт сюда не попадают: у оповещений и приглашений свои списки.

### Отметить уведомления прочитанными

| Метод | Путь | Описание |
|-------|------|----------|
| `POST` | `/notifications/:id/read` | Отметить прочитанной одну запись пользователя; неизвестный id ничего не меняет |
| `POST` | `/notifications/read-all` | Отметить прочитанными все записи пользователя |

**Ответ** `201 Created` — `{ "success": true }`.

---

## Аккаунты

### Создать аккаунт

```http
POST /accounts
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Семейный бюджет",
  "type": "shared",
  "currencyCode": "RUB",
  "icon": "family"
}
```

**Значения type**: `personal`, `business`, `shared`, `investment`, `trip`. Обязательны только `name` и `type`; `currencyCode` по умолчанию `USD`. Для `trip` нужен ещё `tripEndDate` и можно передать `tripStartDate` (по умолчанию сегодня).

`409`, если у пользователя уже есть действующий аккаунт типа `personal`, `business` или `investment` (по одному каждого). `403` при достижении лимита аккаунтов тарифа: Free — 3, Pro — 5, Business — без ограничений; удалённые и архивные не считаются. Аккаунты всех типов, кроме `investment`, создаются с категориями по умолчанию.

**Ответ** `201 Created`
```json
{
  "id": "uuid",
  "name": "Семейный бюджет",
  "type": "shared",
  "currencyCode": "RUB",
  "ownerId": "user-uuid",
  "icon": "family",
  "isActive": true,
  "createdAt": "2024-01-15T10:30:00Z"
}
```

### Список аккаунтов

```http
GET /accounts
Authorization: Bearer <token>
```

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "name": "Личный",
    "type": "personal",
    "currencyCode": "RUB",
    "ownerId": "user-uuid",
    "icon": null,
    "isActive": true,
    "monthAnchorDay": null,
    "fixedCategoryIds": [],
    "createdAt": "2024-01-15T10:30:00.000Z",
    "myRole": "owner"
  }
]
```

Каждая строка — весь аккаунт (пример сокращён) и роль пользователя в `myRole`. Удалённые и архивные аккаунты не входят; закрытая поездка остаётся в списке.

### Получить аккаунт

```http
GET /accounts/:id
Authorization: Bearer <token>
```

Аккаунт с `myRole` и `members` (у каждого `user: { id, name, email }`). `404`, если пользователь не участник.

### Обновить аккаунт

```http
PATCH /accounts/:id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Новое название",
  "icon": "wallet",
  "monthAnchorDay": 10
}
```

**Только для владельца**; для архивного аккаунта — `403` с `code: "ACCOUNT_ARCHIVED"`. Поля, все необязательны: `name`, `currencyCode`, `icon`, `monthAnchorDay`. `monthAnchorDay` (1..31, либо явный `null` для сброса) сдвигает «финансовый месяц» аккаунта для периодов бюджета — например, `10` заставляет месячный период бюджета идти с 10-го по 9-е число вместо с 1-го по последний день месяца. `null`/отсутствие поля означает календарный месяц. Изменение задним числом пересчитывает и прошлые периоды в истории бюджета, не меняя сами расходы/доходы. Дни больше, чем есть в конкретном месяце (например, 31 в феврале), округляются до последнего дня этого месяца. Кроме бюджетов, сервер учитывает его в расчёте свободных денег (Safe-to-Spend), списке счетов к оплате, закрытии месяца, историях месяца, Fat Finder и Wrapped, ежемесячном дайджесте и AI-чате. См. `docs/wiki/features/budgets.md`.

### Отметить категорию как постоянный расход

```http
PUT /accounts/:id/fixed-categories
Authorization: Bearer <token>
Content-Type: application/json

{ "categoryId": "uuid", "fixed": true }
```

Для владельца и редакторов. Отмечает (`true`) одну категорию расходов этого аккаунта как постоянный расход или снимает отметку (`false`). `categoryId` — серверный id или `clientId`; `404`, если такой категории в аккаунте нет. **Ответ** `200 OK` — `{ "fixedCategoryIds": ["uuid"] }`; если у категории два id, в списке оба.

### Удалить аккаунт

```http
DELETE /accounts/:id
Authorization: Bearer <token>
```

Только для владельца. Аккаунт закрывается для всех, но в течение 30 дней его можно восстановить; `400` для аккаунта пользователя по умолчанию. Участники получают уведомление, подключённые приложения теряют доступ. См. `docs/wiki/features/account-restore.md`.

**Ответ** `200 OK` — `{ "success": true }`

### Восстановить удалённый аккаунт

```http
GET /accounts/deleted
Authorization: Bearer <token>
```

Аккаунты, которыми пользователь владел и которые удалил за последние 30 дней, сначала недавно удалённые: `[{ "id", "name", "type", "icon", "currencyCode", "deletedAt", "restorableUntil", "daysLeft" }]`.

```http
GET /accounts/removed
Authorization: Bearer <token>
```

Аккаунты, где пользователь был участником, а удалил их владелец, — чтобы приложение объяснило, куда делся аккаунт: `[{ "id", "name", "ownerName", "restorableUntil" }]`.

```http
POST /accounts/:id/restore
Authorization: Bearer <token>
```

Только для владельца. Возвращает аккаунт вместе с участниками; доступ подключённых приложений остаётся отозванным. `404`, если 30 дней прошли, `403` и `409` — по тем же лимитам, что и при создании аккаунта. **Ответ** `201 Created` — аккаунт.

### Архивировать аккаунт

Архивный аккаунт доступен только для чтения и исчезает из основного списка и всех списков выбора. Обе операции записи — только для владельца. См. `docs/wiki/features/account-archive.md`.

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/accounts/archived` | Архивные аккаунты, где пользователь участник, в форме **Списка аккаунтов** |
| `POST` | `/accounts/:id/archive` | Отправить в архив. `400` для аккаунта пользователя по умолчанию и для поездки — для неё есть **Архивировать поездку** ниже |
| `POST` | `/accounts/:id/unarchive` | Вернуть из архива; `403` и `409` — по тем же лимитам, что и при создании аккаунта. Пропущенные за это время продления подписок не списываются |

**Ответ** операций записи `201 Created` — `{ "success": true }`.

### Передать владение

Владелец предлагает аккаунт другому участнику, и до его согласия ничего не меняется. Предложение действует 14 дней; новое заменяет прежнее. См. `docs/wiki/features/account-ownership-transfer.md`.

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/accounts/ownership-transfers` | Открытые предложения, сделанные пользователем или ему: `[{ "accountId", "accountName", "fromUserId", "fromUserName", "toUserId", "toUserName", "expiresAt" }]` |
| `POST` | `/accounts/:id/ownership-transfer` | Владелец. Тело `{ "memberId": "<id строки участника>" }` |
| `DELETE` | `/accounts/:id/ownership-transfer` | Владелец отменяет предложение или получатель отказывается |
| `POST` | `/accounts/:id/ownership-transfer/accept` | Получатель становится владельцем, прежний владелец — редактором |

**Ответ** операций записи — `{ "success": true }` (`201` для `POST`, `200` для `DELETE`).

**Ошибки** содержат `code`: `TRANSFER_NOT_ALLOWED` (`400` — личный, архивный или удалённый аккаунт либо участник, который не может войти), `TRANSFER_NEEDS_KEY` (`400` — у участника нет ключа зашифрованного аккаунта), `TRANSFER_GONE` (`409` — предложение закрыто или истекло), `TRANSFER_ACCOUNT_LIMIT` и `TRANSFER_TYPE_TAKEN` (`409` — получателю некуда принять аккаунт).

### Создать приглашение

```http
POST /accounts/:id/invitations
Authorization: Bearer <token>
Content-Type: application/json

{
  "email": "friend@example.com",
  "role": "editor",
  "expiresInDays": 7
}
```

Только для владельца. Все поля необязательны: `email` отправляет код письмом, `invitedUserId` (из **Поиска пользователей**) — push-уведомлением, а без них код нужно передать самому. `role` — `editor` (по умолчанию) или `viewer`; `expiresInDays` — от 1 до 30 (по умолчанию 7).

`400` для личного или архивного аккаунта, `409`, если человек уже участник, `403` при достижении лимита участников тарифа владельца: Free — 1 (только сам владелец), Pro — 5, Business — без ограничений.

**Ответ** `201 Created`
```json
{
  "id": "uuid",
  "inviteCode": "a1b2c3d4",
  "role": "editor",
  "status": "pending",
  "expiresAt": "2024-01-22T10:30:00Z"
}
```

### Список приглашений

```http
GET /accounts/:id/invitations
Authorization: Bearer <token>
```

Только для владельца. Ожидающие приглашения аккаунта, сначала новые.

### Отменить приглашение

```http
DELETE /accounts/:id/invitations/:invitationId
Authorization: Bearer <token>
```

Только для владельца. **Ответ** `200 OK` — приглашение, уже со `status: "expired"`. `404`, если оно больше не ожидает ответа.

### Принять приглашение

```http
POST /accounts/invitations/accept
Authorization: Bearer <token>
Content-Type: application/json

{
  "inviteCode": "a1b2c3d4"
}
```

**Ответ** `201 Created` — `{ "member": {...}, "account": {...} }`. `404` для неизвестного кода, `400`, если он использован, истёк или аккаунт в архиве, `409`, если пользователь уже участник.

### Отклонить приглашение

```http
POST /accounts/invitations/decline
Authorization: Bearer <token>
Content-Type: application/json

{
  "inviteCode": "a1b2c3d4"
}
```

**Ответ** `201 Created` — приглашение, уже со `status: "declined"`. `404`, если ожидающего приглашения с таким кодом нет.

### Список участников

```http
GET /accounts/:id/members
Authorization: Bearer <token>
```

**Ответ** `200 OK`
```json
[
  {
    "id": "member-uuid",
    "userId": "user-uuid",
    "role": "owner",
    "joinedAt": "2024-01-01T00:00:00Z",
    "user": {
      "id": "user-uuid",
      "name": "Иван Иванов",
      "email": "ivan@example.com"
    }
  }
]
```

### Обновить роль участника

```http
PATCH /accounts/:id/members/:memberId
Authorization: Bearer <token>
Content-Type: application/json

{
  "role": "viewer"
}
```

Только для владельца. `role` — `editor` или `viewer`; роль самого владельца меняется только через **Передать владение** (здесь — `400`).

### Удалить участника

```http
DELETE /accounts/:id/members/:memberId
Authorization: Bearer <token>
```

Только для владельца; удалить самого владельца нельзя (`400`). В зашифрованном аккаунте удаляется и ключ участника, а `keyRotationNeeded` становится `true`. **Ответ** `200 OK` — `{ "success": true }`.

### Покинуть аккаунт

```http
POST /accounts/:id/leave
Authorization: Bearer <token>
```

`400` для владельца: ему нужно передать владение или удалить аккаунт. **Ответ** `201 Created` — `{ "success": true }`.

### Мои ожидающие приглашения

```http
GET /accounts/invitations/mine
Authorization: Bearer <token>
```

Ожидающие приглашения, адресованные пользователю по id или e-mail, сначала новые: `[{ "id", "accountId", "accountName", "accountType", "inviterName", "role", "createdAt" }]`. Просроченные приглашения и приглашения в удалённый аккаунт в список не попадают; ответ на них — `400`.

### Ответить на приглашение

```http
PATCH /accounts/invitations/:id/respond
Authorization: Bearer <token>
Content-Type: application/json

{ "action": "accept" }
```

`action` — `accept` или `decline`. Приглашение должно быть адресовано вызывающему (иначе `403`) и не должно быть просрочено (`400`); принять приглашение в архивный аккаунт нельзя (`400`). **Ответ** `200 OK` — при согласии `{ "member", "account" }`, при отказе само приглашение.

### Обновить мои платёжные данные (кошелёк поездки)

```http
PATCH /accounts/:id/members/me/payment-info
Authorization: Bearer <token>
Content-Type: application/json

{ "paymentMethod": "blik", "paymentHandle": "+48 600 100 200" }
```

Собственные платёжные данные участника в этом аккаунте, используемые при расчёте поездки. `paymentMethod`: `blik`, `revolut`, `paypal`, `cash`, `other`; `paymentHandle` должен соответствовать `^[A-Za-z0-9+ ._-]{1,50}$`. **Ответ** `200 OK` — сохранённая пара.

### Архивировать поездку

```http
PATCH /accounts/:id/archive-trip
Authorization: Bearer <token>
Content-Type: application/json

{ "force": false }
```

Только владелец (иначе `403`). Закрывает аккаунт типа `trip`: его расходы больше нельзя добавлять, менять, удалять и переносить (`403`). `400`, пока есть неподтверждённые транзакции расчёта, если не передан `force: true`. См. `docs/wiki/features/trip-wallet.md`.

### Расчёт поездки (settle-up)

JWT + контекст аккаунта. Id аккаунта всегда берётся из проверенного гардом `X-Account-Id`, никогда из сегмента пути `:id`.

```http
GET /accounts/:id/settle-up
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `SettleUpResponse` (`packages/shared-types/src/dto/expense.ts`):
```json
{
  "balances": [ { "userId": "uuid", "userName": "Anna", "netAmount": -42.50 } ],
  "suggestedTransfers": [ { "fromUserId": "uuid-a", "toUserId": "uuid-b", "amount": 42.50 } ],
  "currencyCode": "EUR",
  "fxApproximate": false,
  "pendingTransactions": []
}
```

`netAmount` — в валюте аккаунта: положительное — участнику должны, отрицательное — должен он.

```http
POST /accounts/:id/settle-up/pay
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "fromUserId": "uuid-a", "toUserId": "uuid-b", "amount": 42.50 }
```

`fromUserId` — сам вызывающий (иначе `403`), а платёж должен совпадать с одним из `suggestedTransfers` (иначе `400`). После архивации поездки блокируется `TripArchivedGuard` (в статусе `settling` разрешено). **Ответ** `201 Created` — `{ "transactionId", "paymentLink", "manualInstructions", "paymentHandle" }` (`paymentLink` — deep-ссылка Revolut/PayPal, если у получателя она есть; `manualInstructions` равен `true` для BLIK).

```http
PATCH /accounts/:id/settle-up/:txnId/confirm
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Подтвердить может только получатель. Намеренно без гарда архивации, чтобы платёж «в полёте» в принудительно заархивированной поездке всё ещё можно было подтвердить.

```http
GET /accounts/:id/settle-up/recap
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Поездка в цифрах — по всей группе и никогда по отдельным участникам; `400`, пока поездка не закончилась. **Ответ** `200 OK` — `TripRecap` (`packages/shared-types/src/dto/expense.ts`): `{ "currencyCode", "fxApproximate", "total", "memberCount", "dayCount", "perPerson", "perPersonPerDay", "biggestDay": { "date", "amount" }, "topCategories": [{ "name", "amount", "percent" }], "expenseCount" }`. См. `docs/wiki/features/trip-recap.md`.

```http
GET /trip-budget-estimate?days=7&travellers=2
Authorization: Bearer <token>
```

Бюджет новой поездки: медиана дневных трат на человека по завершённым поездкам пользователя, в его валюте. Только JWT. `days` (1–365) и `travellers` (1–50) обязательны; `accountIds` (через запятую) ограничивает набор поездок. **Ответ** `200 OK` — `TripBudgetEstimate`: `{ "available": false }`, если подходящих поездок нет, иначе `{ "available": true, "currencyCode", "basedOnTrips", "confidence", "perPersonPerDay", "total", "days", "travellers", "fxApproximate", "categories" }`; `confidence` — `low` для одной поездки и `ok` для нескольких.

---

## Расходы

Все эндпоинты расходов требуют заголовок `X-Account-Id`. Любая запись закрыта для viewer, а `:id` принимает серверный id или `clientId` устройства. В заархивированной поездке изменение самого расхода и его документов — `403`.

Суммы, количества и координаты сохранённых записей приходят **строками** (`"29.99"`), даты — в виде даты и времени ISO 8601. Чужой личный расход приходит со скрытыми деталями, а изменить его нельзя; см. `docs/wiki/features/private-expense.md`.

### Список расходов

```http
GET /expenses
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `startDate` | ISO 8601 | Фильтр от даты |
| `endDate` | ISO 8601 | Фильтр до даты |
| `categoryId` | UUID | Фильтр по категории |
| `search` | string | Текст в описании или заметках |
| `isDebt` | boolean | Только долги (`true`) или всё, кроме долгов (`false`) |
| `isDebtRepayment` | boolean | То же для возвратов долга |
| `page` | number | Номер страницы, с 1 (по умолч.: 1) |
| `limit` | number | Строк на странице, 1–10000 (по умолч.: 20) |

**Ответ** `200 OK`
```json
{
  "data": [
    {
      "id": "uuid",
      "clientId": "client-uuid",
      "categoryId": "uuid",
      "amount": "1500",
      "discountAmount": null,
      "currencyCode": "RUB",
      "description": "Обед в ресторане",
      "date": "2024-01-15T00:00:00.000Z",
      "time": "12:30",
      "locationLat": "55.7558",
      "locationLng": "37.6173",
      "locationName": "Перекрёсток, ул. Тверская 1",
      "notes": "Деловой обед",
      "receiptUrl": null,
      "isRecurring": false,
      "source": "manual",
      "syncVersion": 1,
      "createdAt": "2024-01-15T12:35:00Z",
      "category": {
        "id": "uuid",
        "name": "Еда и рестораны",
        "icon": "utensils",
        "color": "#FF6B6B"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  }
}
```

Сначала новые. Пример сокращён: в строке есть и остальные поля из **Создать расход** (но не изображение чека), а также `items`, `expenseTags`, `expenseChildren`, `categorySplits`, `projectExpenses`, `createdByUserName` и `createdByApp`. Неизвестный параметр запроса — `400`; `source` принимается, но не фильтрует.

### Создать расход

```http
POST /expenses
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "categoryId": "uuid",
  "amount": 1500.00,
  "discountAmount": 250.00,
  "currencyCode": "RUB",
  "description": "Обед в ресторане",
  "date": "2024-01-15",
  "time": "12:30",
  "location": { "lat": 55.7558, "lng": 37.6173, "name": "Перекрёсток, ул. Тверская 1" },
  "notes": "Деловой обед",
  "isRecurring": false,
  "source": "manual",
  "tagIds": ["tag-uuid-1", "tag-uuid-2"]
}
```

**Обязательные поля:** `localId` (UUID, созданный клиентом, хранится как `clientId`), `amount` (≥ 0), `currencyCode`, `date` и `source`. Повторная отправка того же `localId` обновляет этот расход, а не добавляет второй. Теги, которых сервер не знает, пропускаются.

**Остальные необязательные поля** (`CreateExpenseDto`, `apps/api/src/modules/expenses/dto/index.ts`):

| Поля | Значение |
|------|----------|
| `merchant`, `projectId`, `categoryName` | `categoryName` используется, только если `categoryId` не найден |
| `depositAmount`, `tipAmount` | Залог за тару и чаевые, оба входят в `amount` |
| `paymentMethod`, `paymentCard` | `cash`, `card`, `transfer` или `other`; название карты до 40 символов |
| `items`, `splits` | Строки чека и разбиение по категориям |
| `receiptImageBase64`, `receiptMimeType`, `receiptImageParts` | Фото чека и до 3 следующих частей длинного чека |
| `isRecurring`, `recurringId`, `recurringPeriod`, `recurringEndsOn` | Повторяющийся расход и его последний день |
| `isDebt`, `isDebtRepayment`, `debtContactName`, `debtDueDate`, `relatedDebtIncomeId` | Долги, см. [Долги](#долги) |
| `isPrivate`, `privateUntil`, `isCleared`, `worthIt` | Скрыт от других участников, сверен с банком, оценка «стоило ли того» |
| `paidByUserId`, `splitType`, `shares` | Кто заплатил за расход поездки и как он делится |
| `mergeWithExpenseId`, `externalRef`, `scanAttestation` | Захваченный из банка расход, который заменяет этот чек; номер операции в банке; токен сканирования |
| `encryptedPayload`, `encryptionKeyVersion` | Сквозное шифрование |

**Отпечаток чека:** `receiptFingerprint` (необязательно, 64 символа SHA-256 в нижнем регистре, возвращается [сканированием чека](#сканирование-чека)) сохраняется, чтобы повторную загрузку того же файла можно было отметить ещё до OCR — см. [Проверка дубликата чека](#проверка-дубликата-чека).

**Локация:** `location` — опциональный объект `{ lat, lng, name? }` (хранится в отдельных колонках `locationLat`/`locationLng`/`locationName`, которые возвращают эндпоинты чтения). В `PATCH /expenses/:id` отправьте `"location": null`, чтобы очистить локацию. Она проставляется автоматически по адресу магазина с отсканированного чека (см. [Сканирование чека](#сканирование-чека)) или, если пользователь включил опцию, по GPS устройства в момент создания.

**Ответ** `201 Created`

### Получить расход

```http
GET /expenses/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

### Обновить расход

```http
PATCH /expenses/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "amount": 1800.00,
  "description": "Обед в итальянском ресторане"
}
```

Все поля необязательны, и то, что не передано, не меняется. `tagIds` заменяет весь набор тегов. `localId`, `source`, `items`, `splits`, `categoryName` и поля чека не принимаются (`400`): у строк, разбиения и изображений свои маршруты. Изменение суммы пересчитывает разбиение по категориям из строк чека. **Ответ** `200 OK` — расход.

### Удалить расход

```http
DELETE /expenses/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Мягкое удаление. **Ответ** `200 OK` — `{ "success": true }`

### Массовое обновление расходов

Массовое обновление или мягкое удаление нескольких расходов одним запросом. Обеспечивает работу мобильного режима множественного выбора (массовое удаление / смена категории / добавление тегов / проект).

```http
PATCH /expenses/bulk
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "ids": ["uuid-1", "uuid-2"],
  "categoryId": "uuid",
  "tagIds": ["tag-uuid-1"],
  "projectId": "uuid",
  "isDeleted": false
}
```

**Гарды:** `JwtAuthGuard` + `AccountContextGuard` + `ViewerBlockGuard` + `TripArchivedGuard`.

**Тело** (`BulkUpdateExpensesDto`)
| Поле | Тип | Описание |
|------|-----|----------|
| `ids` | string[] | Обязательное. От 1 до 500 идентификаторов расходов. |
| `categoryId` | string \| null | Опциональное. Назначить категорию; `null` очищает её. |
| `tagIds` | string[] | Опциональное. Теги, добавляемые к каждому расходу. |
| `projectId` | string \| null | Опциональное. Перенести в этот проект; `null` убирает расходы из проекта. `404`, если проект неизвестен. |
| `isDeleted` | boolean | Опциональное. При `true` мягко удаляет расходы (имеет приоритет над остальными полями). |

**Поведение:** Id из других аккаунтов и чужие личные расходы пропускаются. При `isDeleted: true` найденные расходы мягко удаляются; иначе применяются переданные поля (теги добавляются, а не заменяют существующие). Если категория не найдена, она не меняется.

**Примечание:** `ids`, `tagIds` и `projectId` могут быть **серверными PK или локальными `clientId` мобильного клиента** (offline-first). Сервис разрешает оба варианта через `OR: [{ id }, { clientId }]`, поэтому синхронизированные и несинхронизированные строки сопоставляются одинаково.

**Ответ** `200 OK`
```json
{ "updated": 2 }
```

### Отметить расходы сверенными

```http
PATCH /expenses/cleared
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "ids": ["uuid-1", "uuid-2"], "cleared": true }
```

Ставит или снимает отметку «сверено с банком» ровно у этих расходов. Закрыто для viewer и для заархивированной поездки. До 5000 id (серверные или `clientId`); `cleared` по умолчанию `true`. Запланированные расходы пропускаются. См. `docs/wiki/features/transaction-cleared-mark.md`.

**Ответ** `200 OK` — `{ "updated": 2 }`, число расходов, у которых отметка изменилась.

### Позиции расхода

#### Список позиций

```http
GET /expenses/:id/items
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "description": "Яблоки органические",
    "quantity": "2",
    "unitPrice": "199",
    "totalPrice": "398",
    "lineDiscount": "0",
    "sortOrder": 0
  }
]
```

#### Создать позицию

```http
POST /expenses/:id/items
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "description": "Миндальное молоко",
  "quantity": 1,
  "unitPrice": 249.00,
  "totalPrice": 249.00,
  "lineDiscount": 25.00,
  "sortOrder": 1
}
```

`lineDiscount` (необязательно, ≥ 0, принимается и при обновлении) — скидка, напечатанная на этой строке; разделение чека пропорционально учитывает её в долях. Если скидки строк в сумме больше `discountAmount` чека, он повышается до этой суммы.

`expenseAmount` (необязательно, ≥ 0, при создании и обновлении) — новая сумма всего расхода после изменения, записывается в одной транзакции со строкой. Без него сумма расхода не меняется. Любое изменение строк пересчитывает разбиение по категориям. **Ответ** `201 Created` — позиция.

#### Обновить позицию

```http
PATCH /expenses/:id/items/:itemId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "quantity": 2,
  "totalPrice": 498.00
}
```

#### Удалить позицию

```http
DELETE /expenses/:id/items/:itemId?expenseAmount=398
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

`expenseAmount` необязателен, как и выше. **Ответ** `200 OK` — `{ "success": true }`.

### Изображение чека

#### Получить изображение чека

```http
GET /expenses/:id/receipt-image
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ:**
```json
{
  "imageBase64": "/9j/4AAQ...",
  "mimeType": "image/jpeg"
}
```

`mimeType` — `image/jpeg` для фото или `application/pdf` для PDF-чеков (например, из Telegram). `404`, если у расхода нет изображения чека.

#### Сохранить изображение чека

```http
PUT /expenses/:id/receipt-image
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "imageBase64": "/9j/4AAQ...",
  "mimeType": "image/jpeg"
}
```

`imageBase64` — чистый base64, без префикса `data:`; `mimeType` по умолчанию `image/jpeg`. Остальные части прежнего длинного чека удаляются. **Ответ** `200 OK` — `{ "success": true }`.

#### Удалить изображение чека

```http
DELETE /expenses/:id/receipt-image
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Удаляет все части чека. **Ответ** `200 OK` — `{ "success": true }`.

### Части чека

Длинный чек, снятый по частям (до 4), сверху вниз. Часть 1 — это изображение чека выше. См. `docs/wiki/features/long-receipt.md`.

```http
GET /expenses/:id/receipt-parts
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `[{ "index": 1, "imageBase64": "...", "mimeType": "image/jpeg" }]` или `[]`, если чека нет. `?from=2` не включает часть 1.

```http
PUT /expenses/:id/receipt-parts
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "parts": [ { "imageBase64": "/9j/4AAQ...", "mimeType": "image/jpeg" } ] }
```

Закрыто для viewer. Заменяет весь чек на 1–4 изображения (JPEG, PNG или WebP, до 8 МБ каждое; PDF нельзя). **Ответ** `200 OK` — `{ "success": true }`.

### Документы расхода

Файлы, прикреплённые к расходу, например счёт или гарантия: не более 3 на расход, до 5 МБ каждый, PDF, JPEG, PNG или WebP. См. `docs/wiki/features/expense-documents.md`.

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/expenses/:id/documents` | Список: `[{ "id", "name", "mimeType", "sizeBytes", "createdAt" }]` |
| `POST` | `/expenses/:id/documents` | Прикрепить. Тело `{ "name", "mimeType", "dataBase64" }`; `201` и новая запись |
| `GET` | `/expenses/:id/documents/:docId` | Один документ с `dataBase64` |
| `DELETE` | `/expenses/:id/documents/:docId` | Удалить; `{ "success": true }` |

Запись закрыта для viewer и для заархивированной поездки. `400` с сообщением `document_name`, `document_mime`, `document_empty` или `document_size`; `409` с `documents_limit` или, для расхода со сквозным шифрованием, `documents_encrypted`.

### Хранилище чеков

Все расходы с изображением чека, без самих изображений. См. `docs/wiki/features/receipt-vault.md`.

```http
GET /expenses/receipts?search=lidl&page=1&limit=30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса** (все необязательны)
| Параметр | Описание |
|----------|----------|
| `search` | Текст в названии магазина или описании |
| `merchant` | Точное название магазина, без учёта регистра |
| `categoryId`, `categoryName` | Категория по id или `clientId`; имя используется, только если id не передан |
| `startDate`, `endDate` | Диапазон дат, оба дня включены |
| `minAmount`, `maxAmount` | Диапазон сумм, в валюте каждого расхода |
| `page`, `limit` | Страница с 1; от 1 до 60 строк (по умолчанию 30) |

**Ответ** `200 OK` — `{ "data": [{ "id", "clientId", "merchant", "description", "amount", "currencyCode", "date", "encrypted", "isPdf" }], "pagination": {...} }`; `amount` здесь — число. Записи со сквозным шифрованием не попадают в выборку с фильтром по тексту, магазину или сумме.

```http
GET /expenses/receipts/merchants
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `[{ "name", "count" }]`: до 300 магазинов для фильтра, сначала те, где чеков больше.

```http
GET /expenses/receipts/export?startDate=2024-01-01&endDate=2024-12-31&includeIncome=true
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Те же фильтры одним ZIP, который отдаётся потоком: изображения и `index.csv`, не более 100 расходов и 100 МБ. `includeIncome=true` добавляет собственные документы доходов пользователя за те же даты. Если архив обрезан по размеру, в нём есть `export-incomplete.txt`.

**Ответ** `200 OK` — `application/zip` с заголовками `X-Export-Count`, `X-Export-Truncated`, `X-Export-Skipped-Encrypted` и `X-Export-Income-Truncated`. `404`, если ничего не найдено, `409` с `code: "RECEIPT_EXPORT_ENCRYPTED"`, если все найденные записи зашифрованы.

### Стоило ли того?

Оценка, стоила ли покупка своих денег: задаётся полем `worthIt` расхода (`true`, `false` или `null`). Запланированные расходы, долги и доли других людей в разделённом чеке не учитываются. См. `docs/wiki/features/worth-it-rating.md`.

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/expenses/worth-it/summary` | Параметры `from`, `to` (необязательные даты). `{ "byCategory", "byMerchant" }`, каждый — список `{ "key", "label", "currencyCode", "ratedSpend", "notWorthSpend", "regretShare", "ratedCount" }`, сначала с большим `regretShare` (0–1); валюты не смешиваются |
| `GET` | `/expenses/worth-it/check-in` | Неоценённые покупки за последние 14 дней, сначала крупные. Параметры `minAmount` (по умолчанию 10) и `limit` (1–10, по умолчанию 3) |

### Остановить повторение

```http
PATCH /expenses/:id/stop-recurring
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer. Ставит `isRecurring: false` всем расходам серии, и ежедневный cron повторяющихся расходов перестаёт добавлять новые; история сохраняется. **Ответ** `200 OK` — `{ "id": "uuid", "isRecurring": false }`.

### Задать окончание серии

```http
PATCH /expenses/:id/recurring-end
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "endsOn": "2025-06-30" }
```

Закрыто для viewer. Последний день повторяющегося расхода включительно; `null` — без окончания. Действует на всю серию. `400`, если расход не входит в серию. См. `docs/wiki/features/recurring-expenses.md`.

**Ответ** `200 OK` — `{ "id": "uuid", "recurringEndsOn": "2025-06-30T00:00:00.000Z" }`.

### Перенести расход в другой аккаунт

```http
POST /expenses/:id/move
Authorization: Bearer <token>
X-Account-Id: <source-account-uuid>
Content-Type: application/json

{ "targetAccountId": "uuid" }
```

Закрыто для viewer и для заархивированной поездки на стороне источника; вызывающий должен быть не-viewer участником целевого аккаунта. Категории расхода и его строк переносятся по имени без учёта регистра (иначе очищаются); теги, связи с проектами, разбиения по категориям, доли поездки и привязки к детям снимаются; конфликт `clientId` в целевом аккаунте решается новым UUID. `400` — для расхода со сквозным шифрованием или связанного с группой (`code: "EXPENSE_LINKED"`), `409` с `code: "EXPENSE_ALREADY_IN_TARGET"` — если в целевом аккаунте уже есть та же банковская операция.

**Ответ** `201 Created` — `{ "id": "uuid", "accountId": "target-uuid", "categoryId": "uuid-or-null" }`.

### Объединить два расхода

```http
POST /expenses/merge
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "keepId": "uuid",
  "mergeId": "uuid",
  "fieldChoices": { "merchant": true, "notes": false, "categoryId": true, "projectId": false, "tagIds": true, "receiptImage": true }
}
```

Закрыто для viewer. Вливает `mergeId` в `keepId` (например, автоматически захваченное банковское уведомление и отсканированный чек той же покупки). Остающийся расход сохраняет свою сумму и валюту, а `merchant`, `notes`, `categoryId`, проект и изображение чека берёт у объединяемого, если своих нет; флаг `fieldChoices`, равный `true`, берёт поле, даже если своё есть. Теги обоих расходов объединяются всегда, поэтому `tagIds` ни на что не влияет. Позиции чека переходят к остающемуся расходу, если своих у него нет. `400`, если хотя бы один из расходов личный.

**Ответ** `201 Created` — `{ "keptId": "uuid", "mergedId": "uuid" }`.

---

## Доходы

Все эндпоинты доходов требуют заголовок `X-Account-Id`. Любая запись закрыта для viewer, а `:id` принимает серверный id или `clientId` устройства. Суммы сохранённых записей приходят строками, даты — в виде даты и времени ISO 8601, как и у расходов.

### Список доходов

```http
GET /incomes
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `startDate` | ISO 8601 | Фильтр от даты |
| `endDate` | ISO 8601 | Фильтр до даты |
| `categoryId` | UUID | Фильтр по категории |
| `search` | string | Текст в описании или заметках |
| `isDebt` | boolean | Только долги (`true`) или всё, кроме долгов (`false`) |
| `isDebtRepayment` | boolean | То же для возвратов долга |
| `page` | number | Номер страницы, с 1 (по умолч.: 1) |
| `limit` | number | Строк на странице, 1–10000 (по умолч.: 20) |

**Ответ** `200 OK`
```json
{
  "data": [
    {
      "id": "uuid",
      "clientId": "client-uuid",
      "categoryId": "uuid",
      "amount": "200000",
      "currencyCode": "RUB",
      "description": "Зарплата за январь",
      "date": "2024-01-15T00:00:00.000Z",
      "notes": "Основной доход",
      "syncVersion": 1,
      "createdAt": "2024-01-15T10:00:00Z",
      "category": {
        "id": "uuid",
        "name": "Salary",
        "color": "#4CAF50"
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 10,
    "totalPages": 1,
    "hasNext": false,
    "hasPrev": false
  }
}
```

Сначала новые. Пример сокращён: в строке есть все сохранённые поля, а также `incomeTags`, `projectIncomes`, `createdByUserName` и `createdByApp`.

### Создать доход

```http
POST /incomes
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "amount": 200000.00,
  "currencyCode": "RUB",
  "description": "Зарплата за январь",
  "notes": "Основной доход",
  "categoryId": "uuid",
  "date": "2024-01-15T00:00:00Z"
}
```

**Обязательные поля:** `localId`, `amount` (≥ 0), `currencyCode` и `date`; повторная отправка того же `localId` обновляет этот доход. **Остальные необязательные поля:** `source` (по умолчанию `manual`), `categoryName` (используется, только если `categoryId` не найден), `tagIds`, `projectId`, `isDebt`, `isDebtRepayment`, `debtContactName`, `debtDueDate`, `relatedDebtExpenseId`, `childBenefitChildId` (ребёнок, на которого получено пособие), `encryptedPayload`, `encryptionKeyVersion`.

**Ответ** `201 Created`

### Получить доход

```http
GET /incomes/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

### Обновить доход

```http
PATCH /incomes/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "amount": 220000.00,
  "description": "Зарплата за январь (с бонусом)"
}
```

Все поля из **Создать доход**, кроме `localId`, `source` и `categoryName`, каждое необязательно. **Ответ** `200 OK` — доход.

### Удалить доход

```http
DELETE /incomes/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Мягкое удаление. **Ответ** `200 OK` — `{ "success": true }`

### Массовое обновление доходов

```http
PATCH /incomes/bulk
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "ids": ["uuid-1", "uuid-2"], "categoryId": "uuid" }
```

Закрыто для viewer. От 1 до 500 id (серверные PK или `clientId`), в рамках аккаунта; применяет проверенный результат `POST /ai/categorize-uncategorized-income`.

**Ответ** `200 OK` — `{ "updated": 2 }`.

### Документы дохода

Расчётные листы, счета и другие файлы, прикреплённые к доходу. Типы и лимиты те же, что в разделе **Документы расхода**. Видит и меняет файлы только участник, который добавил доход: все остальные, включая владельца аккаунта, получают `403`. См. `docs/wiki/features/income-documents.md`.

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/incomes/:id/documents` | Список: `[{ "id", "name", "mimeType", "sizeBytes", "createdAt" }]` |
| `POST` | `/incomes/:id/documents` | Прикрепить (закрыто для viewer). Тело `{ "name", "mimeType", "dataBase64" }`; `201` и новая запись |
| `GET` | `/incomes/:id/documents/:docId` | Один документ с `dataBase64` |
| `DELETE` | `/incomes/:id/documents/:docId` | Удалить (закрыто для viewer); `{ "success": true }` |
| `GET` | `/incomes/document-marks` | `{ "incomeIds": [...] }` — серверные id и `clientId` доходов пользователя, у которых есть файл |
| `GET` | `/incomes/documents` | Все документы доходов пользователя. Параметры, все необязательны: `search` (имя файла или описание), `startDate`, `endDate`, `minAmount`, `maxAmount`, `page`, `limit` (1–60, по умолчанию 30). `{ "data": [{ "documentId", "incomeId", "name", "mimeType", "sizeBytes", "date", "description", "category", "amount", "currencyCode", "encrypted" }], "pagination": {...} }` |
| `GET` | `/incomes/documents/export` | Те же фильтры одним ZIP с `income-index.csv`, который отдаётся потоком, не более 300 файлов и 100 МБ. Заголовки `X-Export-Count`, `X-Export-Truncated`, `X-Export-Skipped-Encrypted`; `404` и `409` — как при выгрузке чеков |

### Привязать возврат

Отмечает доход как возврат денег за прежний расход. См. `docs/wiki/features/refund-linked-expense.md`.

```http
GET /incomes/:id/refund-candidates
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

До 20 расходов, за которые мог быть этот возврат, сначала самые подходящие: та же валюта, последние 180 дней до даты дохода, невозвращённого остатка хватает. **Ответ** `200 OK` — `[{ "id", "description", "merchant", "amount", "currencyCode", "date", "categoryId", "refundedAmount", "refundableAmount", "score" }]`.

```http
PUT /incomes/:id/refund-link
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "expenseId": "uuid" }
```

Закрыто для viewer. `400`, если валюты разные, возвраты превысили бы расход или одна из записей не подходит (долги, запланированные расходы, доли других людей в разделённом чеке, зашифрованные записи). **Ответ** `200 OK` — доход с `refundOfExpenseId`.

```http
DELETE /incomes/:id/refund-link
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer. Снимает привязку. **Ответ** `200 OK` — доход.

---

## Комментарии к операциям

Обсуждение расхода или дохода в общем аккаунте. JWT + контекст аккаунта; комментировать может и viewer. Для личного аккаунта и аккаунта со сквозным шифрованием — `403`, для чужого личного расхода — `404`. См. `docs/wiki/features/transaction-comments.md`.

### Список комментариев

```http
GET /transaction-comments?entityType=expense&entityId=<uuid>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

`entityType` — `expense` или `income`; `entityId` — серверный id или `clientId`.

**Ответ** `200 OK` — до 200 комментариев, сначала старые:
```json
[
  {
    "id": "uuid",
    "entityType": "expense",
    "entityId": "uuid",
    "authorUserId": "uuid",
    "authorName": "Анна",
    "body": "Это на день рождения?",
    "createdAt": "2024-01-15T12:35:00.000Z"
  }
]
```

### Количество комментариев

```http
GET /transaction-comments/counts?entityType=expense&ids=<uuid-1>,<uuid-2>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Для значков в списке; учитываются первые 200 id. **Ответ** `200 OK` — `{ "<uuid-1>": 3 }`: ключи — переданные id, без тех, у которых комментариев нет. `{}` там, где комментарии недоступны.

### Добавить комментарий

```http
POST /transaction-comments
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "entityType": "expense", "entityId": "uuid", "body": "Это на день рождения?" }
```

`body` — от 1 до 1000 символов. Участник, добавивший операцию, получает push-уведомление, если комментарий написал не он сам. **Ответ** `201 Created` — комментарий.

### Удалить комментарий

```http
DELETE /transaction-comments/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Удалить можно только свой комментарий (иначе `403`). **Ответ** `200 OK` — `{ "deleted": true }`.

---

## Бюджеты

Все эндпоинты бюджетов работают с аккаунтом из заголовка `X-Account-Id` (без него — с аккаунтом пользователя по умолчанию). Запись закрыта для viewer. `:id` — серверный id или клиентский `clientId`. Денежные поля самого бюджета (`amount`) приходят строками, вычисленные значения — числами.

### Список бюджетов

```http
GET /budgets?isActive=true
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

`isActive` необязателен. Сначала новые. Бюджет без `categoryAllocations` охватывает все траты.

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "name": "Бюджет на еду",
    "amount": "30000",
    "currencyCode": "RUB",
    "period": "monthly",
    "startDate": "2024-01-01T00:00:00.000Z",
    "endDate": null,
    "alertThreshold": 80,
    "isActive": true,
    "syncVersion": 1,
    "categoryAllocations": [
      {
        "categoryId": "uuid",
        "amount": "30000",
        "category": {
          "id": "uuid",
          "name": "Еда и рестораны",
          "icon": "utensils",
          "color": "#FF6B6B"
        }
      }
    ],
    "periodOverrides": []
  }
]
```

### Создать бюджет

```http
POST /budgets
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "name": "Бюджет на еду",
  "amount": 30000.00,
  "currencyCode": "RUB",
  "period": "monthly",
  "startDate": "2024-01-01",
  "alertThreshold": 80,
  "categories": [{ "categoryId": "uuid", "amount": 30000.00 }]
}
```

**Значения period**: `daily`, `weekly`, `monthly`, `yearly`, `custom`

`localId`, `name`, `amount`, `currencyCode`, `period` и `startDate` обязательны. Необязательны: `endDate`, `alertThreshold` (процент, по умолчанию 80) и `categories`; `categoryId` — серверный id, `clientId` или название категории, а элемент, которому не нашлось категории в аккаунте, пропускается. Создание **идемпотентно по `localId`**: повторная отправка возвращает существующий бюджет.

**Ответ** `201 Created` — бюджет в том же виде, что и в списке.

### Получить прогресс бюджета

```http
GET /budgets/:id/progress
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Прогресс текущего периода; месячный период учитывает день начала финансового месяца аккаунта. `limit` — лимит этого периода: `amount` бюджета или лимит на период, если он задан (тогда его строка лежит в `periodOverride`). В `spent` не входят запланированные расходы и суммы, которые должны вернуть при разделении чека; возвраты вычтены. `projectedTotal` — прогноз на период плюс `scheduledPayments` (неоплаченные платежи по планам в этом периоде); пока прошло слишком мало времени для прогноза, вместо него берётся `spent`. `estimatedExhaustionDate` есть, только если деньги закончатся до конца периода; `categoryBreakdown` — только у бюджета с категориями. См. `docs/wiki/features/budgets.md`.

**Ответ** `200 OK`
```json
{
  "budget": { "id": "uuid", "name": "Бюджет на еду", "amount": "30000", "period": "monthly" },
  "periodStart": "2024-01-01T00:00:00.000Z",
  "periodEnd": "2024-01-31T23:59:59.999Z",
  "limit": 30000,
  "spent": 19530.00,
  "remaining": 10470.00,
  "overBy": 0,
  "percentageUsed": 65.1,
  "isOverBudget": false,
  "daysRemaining": 16,
  "projectedTotal": 40362.00,
  "scheduledPayments": 0,
  "dailyBurnRate": 1302.00,
  "estimatedExhaustionDate": "2024-01-24T09:00:00.000Z",
  "categoryBreakdown": [
    {
      "categoryId": "uuid",
      "categoryName": "Еда и рестораны",
      "categoryColor": "#FF6B6B",
      "allocated": 30000,
      "spent": 19530.00,
      "remaining": 10470.00,
      "percentageUsed": 65.1,
      "isOverBudget": false,
      "ownSpent": 19530.00,
      "subcategories": []
    }
  ]
}
```

### Обновить бюджет

```http
PATCH /budgets/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "amount": 35000.00,
  "alertThreshold": 75
}
```

Любое поле создания, кроме `localId`, а также `isActive`. `categories` заменяет весь список категорий бюджета. Смена `currencyCode` удаляет лимиты на отдельные периоды.

**Ответ** `200 OK` — обновлённый бюджет.

### Удалить бюджет

```http
DELETE /budgets/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `{ "success": true }`

### Получить бюджет

```http
GET /budgets/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

### Лимит на один период

```http
PUT /budgets/:id/period-limits/:periodStart
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "amount": 1500, "note": "holidays" }
```

Меняет лимит только текущего или следующего периода; `amount` бюджета не меняется. `note` необязательна (до 200 символов). Возвращает бюджет с `periodOverrides`. `400` — для бюджета `custom`, если `periodStart` не первый день текущего или следующего периода, при шифровании уровня 2+, а также для заметки на уровне 1. Наблюдатель получает `403`. `DELETE /budgets/:id/period-limits/:periodStart` отменяет изменение и возвращает бюджет. `amount` — от 0.01. Прогресс возвращает действующий `limit`; записи истории содержат `limit`, `baseLimit`, `isAdjusted`, `note`. См. `docs/wiki/features/budget-period-limit.md`.

### История бюджета

```http
GET /budgets/:id/history?periods=6
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Текущий период и предыдущие, от старых к новым. `periods` по умолчанию 6, ограничивается диапазоном 1–12; месячные периоды учитывают день начала финансового месяца аккаунта. Бюджет `custom` возвращает `[]`.

**Ответ** `200 OK`
```json
[
  {
    "periodStart": "2026-08-01T00:00:00.000Z",
    "periodEnd": "2026-08-31T23:59:59.999Z",
    "limit": 2000,
    "baseLimit": 2000,
    "isAdjusted": false,
    "note": null,
    "actual": 2140.50,
    "isOverBudget": true
  }
]
```

### Подсказки лимитов

```http
GET /budgets/suggestions
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Предлагаемые месячные лимиты по категориям в валюте отображения пользователя: округлённая медиана трёх последних полных финансовых месяцев. Категории нужны траты хотя бы в двух из них. Если траты есть меньше чем в двух месяцах, приходит `eligible: false` и пустой список. Без AI, бесплатно.

**Ответ** `200 OK`
```json
{
  "eligible": true,
  "currencyCode": "PLN",
  "monthsWithData": 3,
  "suggestions": [
    { "categoryId": "uuid", "categoryName": "Продукты", "amount": 1500, "monthsWithSpend": 3, "alreadyBudgeted": false }
  ]
}
```

---

## Категории

Все эндпоинты категорий работают с аккаунтом из заголовка `X-Account-Id` (без него — с аккаунтом пользователя по умолчанию). Для записи нужна роль `editor` или выше.

### Список категорий

```http
GET /categories
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Сначала системные категории, затем собственные категории аккаунта, по названию. Архивные тоже приходят (`isArchived: true`).

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "accountId": "uuid",
    "name": "Еда и рестораны",
    "icon": "utensils",
    "color": "#FF6B6B",
    "type": "expense",
    "isSystem": false,
    "systemKey": null,
    "nameCustomized": false,
    "parentId": null,
    "isArchived": false,
    "coicopDivision": "CP01",
    "spendingNature": null,
    "syncVersion": 1
  }
]
```

### Создать категорию

```http
POST /categories
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "Кофейни",
  "icon": "coffee",
  "color": "#8B4513",
  "type": "expense",
  "parentId": "food-category-uuid"
}
```

**Значения type**: `expense`, `income`

Обязательны только `name` и `type`. Необязательный `clientId` (локальный id устройства) делает создание **идемпотентным**: повторная отправка с тем же `clientId` возвращает строку, созданную в первый раз. Если такое название в аккаунте уже есть (или это та же встроенная категория на другом языке), возвращается эта категория, при необходимости восстановленная из архива. Все маршруты ниже понимают `:id` и как серверный id, и как этот `clientId`.

Уровней вложенности два: `400` (`Invalid parent category`), если родитель сам является подкатегорией, находится в архиве, имеет другой `type` или если одна из двух категорий — категория залога за тару.

**Ответ** `201 Created` — категория.

### Обновить категорию

```http
PATCH /categories/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "Кофе и чай",
  "color": "#654321",
  "coicopDivision": "CP01"
}
```

`coicopDivision` (`TOTAL`, `CP01` … `CP13`) задаёт ценовую группу, с весом которой категория учитывается в [реальной зарплате](#реальная-зарплата); изменение сбрасывает кэш реальной зарплаты аккаунта. `spendingNature` (`essential`, `flexible` или `null` — значение по умолчанию) определяет, куда категория попадёт в [обязательных и необязательных тратах](#обязательные-и-необязательные-траты). Для системной категории оба поля дают `403`.

Принимаются также `type`, `icon`, `parentId` (`null` делает категорию корневой). Категории с подкатегориями нельзя назначить родителя (`400`). `409` — если такие название и тип уже есть у другой категории аккаунта, в том числе удалённой: `details` содержит `{ "name", "type", "conflictIsDeleted" }`.

**Ответ** `200 OK` — обновлённая категория.

### Удалить категорию

```http
DELETE /categories/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Помечает удалённой категорию, на которую ничего не ссылается.

**Ответ** `200 OK` — категория с `isDeleted: true`.

- `404` — категория не найдена.
- `409` — у неё остались связанные записи. Перенесите их через **Объединить категории** или отправьте категорию в архив.

```json
{
  "statusCode": 409,
  "message": "Category has related records",
  "details": {
    "expenses": 5,
    "incomes": 0,
    "budgetCategories": 1,
    "splits": 0,
    "children": 0
  }
}
```

Системная категория — одна строка на все аккаунты, поэтому её удаление скрывает категорию у всех.

### Объединить категории

```http
POST /categories/:id/merge
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "targetId": "uuid" }
```

Переносит расходы, доходы, части разделённых расходов, строки чеков, выученные правила, лимиты бюджетов и подкатегории в `targetId`, затем помечает исходную категорию удалённой. Если обе категории есть в одном бюджете, их лимиты складываются. Отмены нет. `400` — исходная категория системная; цель — та же категория, архивная или другого `type`; категория или её живые записи зашифрованы. См. `docs/wiki/features/category-merge.md`.

**Ответ** `201 Created`
```json
{
  "merged": true,
  "sourceId": "uuid",
  "targetId": "uuid",
  "moved": { "expenses": 12, "incomes": 0, "splits": 2, "budgetCategories": 1, "children": 0 }
}
```

### Архивировать и восстановить категорию

| Метод и путь | Действие |
|--------------|----------|
| `POST /categories/:id/archive` | Убирает категорию и её подкатегории из списков выбора и автоматической категоризации; существующие записи её сохраняют |
| `POST /categories/:id/restore` | Возвращает категорию с подкатегориями, а для подкатегории — и её родителя |

Оба отвечают `201 Created` с `{ "categories": [ ... ] }`: все категории, состояние которых изменилось; пусто, если менять было нечего. `400` — для системной категории. См. `docs/wiki/features/category-archive.md`.

---

## Теги

Все эндпоинты тегов работают с аккаунтом из заголовка `X-Account-Id` (без него — с аккаунтом пользователя по умолчанию). Запись закрыта для viewer. id тега и расхода — серверный или клиентский `clientId`.

### Список тегов

```http
GET /tags
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Сначала самые используемые.

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "name": "командировка",
    "color": "#3498DB",
    "icon": "briefcase",
    "usageCount": 12,
    "syncVersion": 1,
    "createdAt": "2026-01-15T10:00:00.000Z"
  }
]
```

### Создать тег

```http
POST /tags
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "командировка",
  "color": "#3498DB",
  "icon": "briefcase",
  "clientId": "client-generated-id"
}
```

Обязательно только `name` (до 30 символов); `color` — `#RRGGBB`, `icon` — до 50 символов. Создание идемпотентно по названию: существующий тег возвращается без изменений, удалённый восстанавливается.

**Ответ** `201 Created` — тег.

### Обновить тег

```http
PATCH /tags/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "рабочая-поездка",
  "color": "#2980B9"
}
```

### Удалить тег

```http
DELETE /tags/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — тег с `isDeleted: true`.

### Добавить тег к расходу

```http
POST /tags/:id/expenses/:expenseId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `201 Created` — `{ "success": true }`

### Удалить тег с расхода

```http
DELETE /tags/:id/expenses/:expenseId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `{ "success": true }`

REST-маршрута для тегов **дохода** нет: методы `TagsService.addToIncome`/`removeFromIncome` существуют, но ни один контроллер их не открывает.

---

## Проекты

Все эндпоинты проектов работают с аккаунтом из заголовка `X-Account-Id` (без него — с аккаунтом пользователя по умолчанию). Запись закрыта для viewer. id проекта, расхода и дохода — серверный или клиентский `clientId`.

### Список проектов

```http
GET /projects?archived=false
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `archived` | boolean | `false` убирает архивные проекты; без параметра или с `true` возвращаются все |

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "name": "Ремонт кухни",
    "description": "Полный ремонт кухни",
    "color": "#E74C3C",
    "icon": "home",
    "startDate": "2026-01-01T00:00:00.000Z",
    "endDate": "2026-03-31T00:00:00.000Z",
    "budget": "300000",
    "currencyCode": "RUB",
    "isArchived": false,
    "syncVersion": 1,
    "createdAt": "2026-01-01T10:00:00.000Z",
    "_count": { "projectExpenses": 8, "projectIncomes": 0 }
  }
]
```

### Получить проект

```http
GET /projects/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
Проект и его связи: `projectExpenses[].expense` и `projectIncomes[].income`.

### Создать проект

```http
POST /projects
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "name": "Ремонт кухни",
  "description": "Полный ремонт кухни",
  "color": "#E74C3C",
  "icon": "home",
  "startDate": "2026-01-01",
  "endDate": "2026-03-31",
  "budget": 300000.00,
  "currencyCode": "RUB"
}
```

Обязательны только `localId` (UUID) и `name` (до 100 символов); `description` — до 500, `color` — `#RRGGBB`, `icon` — до 50. Создание идемпотентно по `localId`: повторная отправка обновляет тот же проект.

**Ответ** `201 Created` — проект.

### Обновить проект

```http
PATCH /projects/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "Ремонт кухни — фаза 2",
  "budget": 450000.00,
  "isArchived": false
}
```

### Удалить проект

```http
DELETE /projects/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — проект с `isDeleted: true`.

### Добавить расход в проект

```http
POST /projects/:id/expenses
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "expenseId": "expense-uuid"
}
```

`expenseId` должен быть UUID.

**Ответ** `201 Created` — связь.

### Удалить расход из проекта

```http
DELETE /projects/:id/expenses/:expenseId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — связь с `isDeleted: true`.

### Добавить доход в проект

```http
POST /projects/:id/incomes
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "incomeId": "income-uuid"
}
```

`incomeId` должен быть UUID.

**Ответ** `201 Created` — связь.

### Удалить доход из проекта

```http
DELETE /projects/:id/incomes/:incomeId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — связь с `isDeleted: true`.

### Получить аналитику проекта

```http
GET /projects/:id/analytics
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "totalExpenses": 192000.00,
  "totalIncome": 0,
  "netAmount": -192000.00,
  "expenseCount": 8,
  "incomeCount": 0,
  "budgetRemaining": 108000.00,
  "expensesByCategory": [
    {
      "categoryId": "uuid",
      "categoryName": "Материалы",
      "amount": 126000.00,
      "count": 5
    }
  ],
  "timeline": [
    {
      "date": "2026-01-15",
      "expenses": 27000.00,
      "income": 0
    }
  ]
}
```

Итоги — в `currencyCode`: в валюте проекта, а если её нет, в валюте пользователя. Запланированные расходы не учитываются. Сумма без известного курса не входит в итог, и тогда `fxApproximate` равен `true`. У проекта без бюджета `budgetRemaining` равен `null`; расходы без категории собраны под `categoryId: "uncategorized"`.

---

## Разделение расходов по категориям

Разделение позволяет распределить один расход по нескольким категориям.

### Установить разделение для расхода

```http
POST /expenses/:id/splits
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "splits": [
    {
      "categoryId": "food-uuid",
      "amount": 1800.00,
      "percentage": 60,
      "notes": "Продукты"
    },
    {
      "categoryId": "household-uuid",
      "amount": 1200.00,
      "percentage": 40,
      "notes": "Бытовая химия"
    }
  ]
}
```

Закрыто для viewer. Список заменяет прежнее разделение. `:id` — серверный id или `clientId`. `categoryId` — серверный id, `clientId` или название категории; `400`, если такой категории в аккаунте нет. Если части не дают в сумме расход, они пропорционально подгоняются под него; все нули — `400`. Пустой список удаляет разделение. Разделить приватный расход другого участника нельзя.

**Ответ** `201 Created` — расход целиком; разделение лежит в `categorySplits`:
```json
{
  "id": "expense-uuid",
  "categorySplits": [
    {
      "id": "uuid",
      "expenseId": "expense-uuid",
      "categoryId": "food-uuid",
      "amount": "1800",
      "percentage": "60",
      "notes": "Продукты",
      "category": { "id": "food-uuid", "name": "Еда и рестораны" }
    },
    {
      "id": "uuid",
      "expenseId": "expense-uuid",
      "categoryId": "household-uuid",
      "amount": "1200",
      "percentage": "40",
      "notes": "Бытовая химия",
      "category": { "id": "household-uuid", "name": "Бытовые товары" }
    }
  ]
}
```

### Удалить разделение расхода

```http
DELETE /expenses/:id/splits
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer. **Ответ** `200 OK` — `{ "success": true }`

**Примечание:** Если расход разделён, аналитика агрегирует по категориям разделения вместо единственной категории расхода.

---

## Кошелёк

Все эндпоинты кошелька работают с аккаунтом из заголовка `X-Account-Id` (без него — с аккаунтом пользователя по умолчанию). Запись закрыта для viewer.

### Установить баланс

```http
POST /wallet
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "currencyCode": "RUB",
  "initialAmount": 300000.00
}
```

Задаёт начальный баланс валюты: создаёт строку либо обновляет её и возвращает, если она была удалена. `localId` необязателен; `initialAmount` не может быть отрицательным.

**Ответ** `201 Created` — строка баланса.

### Список балансов

```http
GET /wallet
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "currencyCode": "RUB",
    "initialAmount": "300000",
    "syncVersion": 1
  },
  {
    "id": "uuid",
    "currencyCode": "EUR",
    "initialAmount": "2000",
    "syncVersion": 1
  }
]
```

### Получить сводку по кошельку

```http
GET /wallet/summary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Возвращает по одной записи на каждую валюту, в которой на счёте **есть деньги** —
все валюты со строкой в `wallet_balances`, плюс все валюты, у которых есть
движения (доход, расход, обмен, перевод), но строки ещё нет. У выведенной валюты
`initialAmount: 0`, поэтому её `currentBalance` — ровно сумма транзакций; сама
строка создаётся в фоне, чтобы следующее чтение её уже нашло.

Валюта, строку которой удалили через `DELETE /wallet/:currencyCode`, в ответ не
попадает даже при наличии движений — удаление валюты это осознанное «скрыть», и
оно должно переживать следующую транзакцию в ней. Чтобы вернуть, задайте для неё
баланс заново.

**Ответ** `200 OK`
```json
{
  "balances": [
    {
      "currencyCode": "EUR",
      "initialAmount": 2000,
      "totalIncomes": 500,
      "totalExpenses": 320.50,
      "totalExchangedIn": 0,
      "totalExchangedOut": 0,
      "totalTransferredIn": 0,
      "totalTransferredOut": 0,
      "totalAdjustments": -20,
      "currentBalance": 2159.50
    }
  ]
}
```

### Сводки по всем моим аккаунтам

```http
GET /wallet/summaries
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Балансы кошелька для **всех** аккаунтов пользователя за один запрос — форме перевода нужен баланс и другого аккаунта. Гард контекста аккаунта на уровне класса остаётся, но `X-Account-Id` намеренно игнорируется: членства перечисляются по пользователю; каждая строка строится тем же `buildWalletBalanceRow`, что и в `GET /wallet/summary`, поэтому оба экрана показывают одинаковый баланс. См. `docs/wiki/features/account-transfers.md`.

**Ответ** `200 OK` — `{ "accounts": [ { "accountId": "uuid", "balances": [ /* как в сводке кошелька */ ] } ] }`.

### Исправить баланс

```http
POST /wallet/adjustments
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "currencyCode": "PLN", "actualBalance": 1214.50 }
```

Записывает разницу между настоящим балансом и рассчитанным. Меняется только кошелёк; траты, бюджеты и аналитика остаются прежними. Закрыто для viewer; для архивной поездки — `403`. `400` — для валюты, которой нет в кошельке. Если разницы нет, `adjustment` равен `null` и ничего не сохраняется. `untrackedThisMonth` — сумма исправлений в меньшую сторону за этот месяц в этой валюте. См. `docs/wiki/features/wallet-balance-true-up.md`.

**Ответ** `201 Created`
```json
{
  "adjustment": {
    "id": "uuid",
    "accountId": "uuid",
    "currencyCode": "PLN",
    "delta": -35.5,
    "balanceBefore": 1250,
    "balanceAfter": 1214.5,
    "createdAt": "2026-12-01T10:00:00.000Z"
  },
  "untrackedThisMonth": 35.5
}
```

`GET /wallet/adjustments` возвращает все исправления аккаунта, сначала новые, массивом таких же объектов.

### История баланса (по дням)

```http
GET /wallet/balance-history?days=30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Ежедневные снимки баланса по каждой валюте за последние N дней. `days` по умолчанию `30`, максимум `90`.

> **Примечание:** оставлено для уже выпущенных версий приложения. Текущий мобильный клиент использует месячный эндпоинт ниже.

**Ответ** `200 OK`
```json
{
  "points": [
    { "date": "2026-06-01", "balances": { "USD": 5000.00, "EUR": 2000.00 } },
    { "date": "2026-06-02", "balances": { "USD": 4950.00, "EUR": 2000.00 } }
  ],
  "currencies": ["USD", "EUR"]
}
```

### История баланса (по месяцам)

```http
GET /wallet/balance-history/monthly?months=6
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Чистое изменение баланса по каждой валюте за каждый календарный месяц (доход +, расход −, обмен ±, переводы ±, исправления баланса ±). `months` по умолчанию `6`, ограничено диапазоном `1`–`12`. Возвращаются все месяцы диапазона, включая месяцы без операций; в `deltas` есть только валюты, по которым были движения. `adjustments` повторяет исправления, уже учтённые в `deltas`. `monthEndRates` — курсы на последний день каждого месяца, кроме текущего (`1 EUR = курс`); если курсы получить не удалось, месяца в ответе нет. См. `docs/wiki/features/wallet-balance-history.md`.

**Ответ** `200 OK`
```json
{
  "months": [
    { "month": "2026-01", "deltas": { "USD": 320.00, "EUR": -50.00 }, "adjustments": { "EUR": -50.00 } },
    { "month": "2026-02", "deltas": { "USD": -120.50 }, "adjustments": {} }
  ],
  "currencies": ["USD", "EUR"],
  "monthEndRates": { "2026-01": { "EUR": 1, "USD": 1.08 } }
}
```

### Удалить баланс

```http
DELETE /wallet/:currencyCode
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Скрывает валюту из кошелька. Это soft delete, и он действует до тех пор, пока для
этой валюты снова не задать баланс: валюта с удалённой строкой **не** выводится
из своих движений заново, в отличие от валюты, у которой строки никогда не было
(см. **Получить сводку по кошельку**).

**Ответ** `200 OK` — `{ "success": true }`; `404`, если у валюты нет строки баланса.

---

## Правила категорий для продавцов

Выученные связи `продавец → категория`. Правило запоминается, когда пользователь меняет категорию или продавца у расхода — по одному или массово; приватные расходы ничему не учат, а разовое исключение из привычной категории продавца не запоминается. Категорию подставляют импорт из банков и Wise, распознавание чеков и подсказки категорий; правило с архивной категорией приостановлено. Аккаунт берётся из заголовка `X-Account-Id` (без него — аккаунт по умолчанию). См. `docs/wiki/features/merchant-category-rules.md`.

### Список правил

```http
GET /merchant-rules
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "merchantNormalized": "amazon",
    "categoryId": "uuid",
    "categoryName": "Shopping",
    "categoryIcon": "cart",
    "categoryArchived": false,
    "createdAt": "2026-06-15T10:00:00.000Z",
    "updatedAt": "2026-06-15T10:00:00.000Z"
  }
]
```

### Удалить правило

```http
DELETE /merchant-rules/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Перестаёт автоматически назначать эту категорию. **Роль viewer заблокирована** (403).

**Ответ** `200 OK` с пустым телом; `404`, если в этом аккаунте такого правила нет.

### Предпросмотр повторного применения правила

```http
GET /merchant-rules/:id/reapply-preview
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Сколько существующих расходов этого продавца лежит в других категориях и перейдёт в категорию правила. Запланированные, долговые, зашифрованные расходы и суммы к возврату при разделении чека не учитываются.

**Ответ** `200 OK`
```json
{
  "ruleId": "uuid",
  "merchantNormalized": "amazon",
  "targetCategoryId": "uuid",
  "targetCategoryName": "Shopping",
  "totalCount": 7,
  "groups": [ { "categoryId": "uuid", "categoryName": "Other", "count": 5 } ]
}
```

### Повторно применить правило

```http
POST /merchant-rules/:id/reapply
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "categoryIds": ["uuid"] }
```

Закрыто для viewer. Переносит расходы продавца из перечисленных исходных категорий в категорию правила. В `categoryIds` нужен хотя бы один id. **Ответ** `201 Created` — `{ "updated": 5 }`; `0`, если категория правила в архиве.

---

## Обмен валют

Все эндпоинты обмена валют работают с аккаунтом из заголовка `X-Account-Id` (без него — с аккаунтом пользователя по умолчанию). Запись закрыта для viewer. `:id` — серверный id или клиентский `clientId`. Суммы и `exchangeRate` сохранённого обмена приходят строками.

### Создать обмен

```http
POST /currency-exchanges
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "fromCurrency": "RUB",
  "toCurrency": "EUR",
  "fromAmount": 100000.00,
  "toAmount": 920.00,
  "exchangeRate": 0.0092,
  "date": "2024-01-15",
  "notes": "Ежемесячный обмен"
}
```

Обязательно всё, кроме `notes`. `400`, если валюты совпадают.

**Ответ** `201 Created` — обмен.

### Список обменов

```http
GET /currency-exchanges?startDate=2024-01-01&endDate=2024-01-31&currency=EUR
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Все фильтры необязательны; `currency` ищет в обеих валютах обмена.

**Ответ** `200 OK` — массив обменов, сначала новые.

### Получить курсы валют

```http
GET /currency-exchanges/rates?base=RUB
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "base": "RUB",
  "rates": {
    "EUR": 0.0092,
    "GBP": 0.0079,
    "USD": 0.011
  },
  "updatedAt": "2024-01-15T10:00:00.000Z"
}
```

`base` по умолчанию `USD`. Возвращаются только поддерживаемые приложением валюты. Курсы кэшируются на час; если провайдер недоступен, приходят последние известные с прежним `updatedAt`.

### Получить обмен

```http
GET /currency-exchanges/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

### Удалить обмен

```http
DELETE /currency-exchanges/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `{ "success": true }`

### Обновить обмен

```http
PATCH /currency-exchanges/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "toAmount": 925.00, "exchangeRate": 0.925, "notes": "Исправлено" }
```

Закрыто для viewer. Любые из `fromCurrency`, `toCurrency`, `fromAmount`, `toAmount`, `exchangeRate`, `date`, `notes`.

---

## Оповещения о курсе

«Сообщить, когда пара достигнет моей цели». Ресурс **личный**: строки привязаны только к
`userId`, поэтому оповещение действует на всех счетах пользователя и никогда не видно
другим участникам общего счёта.

Все три эндпоинта закрыты `JwtAuthGuard + AccountContextGuard`, то есть обычный заголовок
`X-Account-Id` от мобильного клиента принимается, но сервис **полностью его игнорирует** —
так же, как `GET /wallet/summaries`. `ViewerBlockGuard` нет: наблюдатель может
задать личную цель по курсу так же, как валюту отображения или акцентный цвет.

### Создать оповещение

```http
POST /rate-watches
Authorization: Bearer <token>
Content-Type: application/json

{
  "fromCurrency": "EUR",
  "toCurrency": "PLN",
  "targetRate": 4.35,
  "direction": "above"
}
```

`direction` — `above` или `below`; сравнивается всегда курс вида `1 fromCurrency =
<rate> toCurrency`. Обе валюты должны быть из поддерживаемого списка
(`USD`, `EUR`, `PLN`, `GBP`, `UAH`, `RUB`, `BYN`, `CZK`, `SEK`, `NOK`, `DKK`, `HUF`,
`RON`, `CHF`, `BRL`) и различаться. `targetRate` проверяется
на диапазон `[0.000001, 999999]` — колонка `Decimal(12,6)`.

**Ответ** `201 Created`
```json
{
  "id": "uuid",
  "userId": "user-uuid",
  "fromCurrency": "EUR",
  "toCurrency": "PLN",
  "targetRate": 4.35,
  "direction": "above",
  "isActive": true,
  "createdAt": "2026-09-02T12:00:00Z",
  "triggeredAt": null,
  "triggeredRate": null
}
```

`400 Bad Request` — неподдерживаемая валюта, `fromCurrency === toCurrency` либо у
пользователя уже **20** активных оповещений (`MAX_ACTIVE_WATCHES`; это защита от
злоупотребления, поэтому проверка count-then-create намеренно не атомарна).

### Список оповещений

```http
GET /rate-watches
Authorization: Bearer <token>
```

Все оповещения текущего пользователя, новые первыми — **включая сработавшие за последние 90 дней**
(`isActive: false`): это единственная запись о том, что оповещение отработало. Фильтрация
по конкретной паре выполняется на клиенте.

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "userId": "user-uuid",
    "fromCurrency": "EUR",
    "toCurrency": "PLN",
    "targetRate": 4.35,
    "direction": "above",
    "isActive": false,
    "createdAt": "2026-09-02T12:00:00Z",
    "triggeredAt": "2026-09-02T15:00:00Z",
    "triggeredRate": 4.3512
  }
]
```

### Удалить оповещение

```http
DELETE /rate-watches/:id
Authorization: Bearer <token>
```

**Ответ** `200 OK`
```json
{ "success": true }
```

Удаление — это и способ отключить оповещение: отдельной настройки уведомлений для
`rate_watch_hit` нет (само существование оповещения и есть согласие, так же как у
`account_invitation` / `split_payment_claimed`). Строка другого пользователя даёт
`404 Not Found`, а не `403`, чтобы ответ не выдавал её существование.

### Как выполняется проверка

`ExchangeRateAlertCron` запускается раз в час (`0 * * * *`), листает активные оповещения
через `paginateById` и группирует каждую страницу по `fromCurrency` перед вызовом общего
`ExchangeRateService` — поэтому один прогон стоит не более одного запроса к провайдеру на
каждую `fromCurrency` на странице активных оповещений, независимо от числа пользователей и
оповещений. Неизвестный курс `toCurrency` пропускается и проверяется через час.

Оповещение **одноразовое**: при попадании строка переводится в `isActive: false` с
`triggeredAt`/`triggeredRate` **до** отправки пуша (чтобы два одновременных прогона не
отправили его дважды), а при неудачной отправке возвращается в активное состояние, чтобы
следующий прогон повторил — у одноразового оповещения нет другой поверхности, которая
сообщила бы о срабатывании, поэтому потерянный пуш не должен стать окончательным. Пуш
(`rate_watch_hit`, локализован на всех языках приложения) несёт
`{ fromCurrency, toCurrency, watchId, targetRate }` и открывает экран обмена в мобильном приложении с уже выбранной парой.

Ежедневная задача (`3 3 * * *`) удаляет оповещения, сработавшие больше 90 дней назад.

---

## Переводы между счетами

Эндпоинты закрыты `JwtAuthGuard + AccountContextGuard`, то есть вы действуете от имени
счёта из `X-Account-Id` (без него — счёта по умолчанию), и он должен быть стороной перевода
(отправителем или получателем). Для записи дополнительно требуется быть участником
**обоих** счетов и не быть наблюдателем на списывающей стороне, а оба счёта не должны быть удалены или в архиве — правило «изменить или
удалить перевод может тот, кто мог бы его создать», проверяется на каждой записи, а не
только при смене счетов.

`GET` возвращает все переводы, которые касаются счёта, **независимо от автора**: кошелёк
считает переводы по счёту без фильтра по пользователю, поэтому баланс общего счёта и так
всегда учитывал перевод, сделанный другим участником. Поле `userId` в строке —
только атрибуция автора.

Перевод можно перенести на счета, при которых текущий счёт перестаёт быть стороной, —
именно так с экрана Family исправляется «эти деньги ушли на House, а не на Family»: строка
переезжает к двум счетам, которым теперь принадлежит. Суммы и
`exchangeRate` приходят строками. См. `docs/wiki/features/account-transfers.md`.

### Создать перевод

```http
POST /account-transfers
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "fromAccountId": "source-account-uuid",
  "fromCurrency": "USD",
  "fromAmount": 1000.00,
  "toAccountId": "destination-account-uuid",
  "toCurrency": "EUR",
  "toAmount": 920.00,
  "exchangeRate": 0.92,
  "date": "2024-01-15T00:00:00Z",
  "notes": "Ежемесячный перевод на личный",
  "countAsIncome": false
}
```

При `countAsIncome: true` дополнительно создаётся запись `Income` на счёте-получателе
(clientId `transfer-income-<localId>`), и именно она учитывается в балансе получателя —
входящий перевод попадает в `transferredIn` только при `countAsIncome: false`, поэтому
деньги никогда не считаются дважды.

Создание **идемпотентно по `localId`**: повторная отправка запроса, ответ на который был
потерян, возвращает существующую строку, а не дубликат и не `500` (на это опирается
очередь записи в мобильном приложении).

`countAsIncome` (по умолчанию `false`) и `notes` (до 500 символов) необязательны.

**Ответ** `201 Created`
```json
{
  "id": "uuid",
  "clientId": "client-generated-uuid",
  "userId": "user-uuid",
  "fromAccountId": "source-account-uuid",
  "fromCurrency": "USD",
  "fromAmount": "1000",
  "toAccountId": "destination-account-uuid",
  "toCurrency": "EUR",
  "toAmount": "920",
  "exchangeRate": "0.92",
  "date": "2024-01-15T00:00:00.000Z",
  "notes": "Ежемесячный перевод на личный",
  "countAsIncome": false,
  "linkedIncomeId": null,
  "createdAt": "2024-01-15T12:00:00.000Z",
  "updatedAt": "2024-01-15T12:00:00.000Z"
}
```

### Список переводов

```http
GET /account-transfers
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — массив таких же объектов, сначала новые.

### Изменить перевод

```http
PATCH /account-transfers/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "toAccountId": "other-account-uuid",
  "toCurrency": "PLN",
  "toAmount": 6000.00
}
```

Все поля необязательны: `fromAccountId`, `toAccountId`, `fromCurrency`, `toCurrency`,
`fromAmount`, `toAmount`, `exchangeRate`, `date`, `notes`, `countAsIncome`. Валюта едет
**вместе** со счётом — перенести перевод и оставить старую валюту значило бы сохранить
бессмысленную строку.

Переключение `countAsIncome` создаёт или помечает удалённой связанную запись `Income`;
смена `toAccountId` переносит этот доход на новый счёт-получатель, иначе деньги остались бы
на счёте, к которому перевод больше не относится.

`:id` сопоставляется с серверным id **или** с клиентским `clientId`: мобильный клиент
адресует строку локальным id, пока pull кошелька не подставит серверный.

**Ответ** `200 OK` — обновлённый перевод.

### Удалить перевод

```http
DELETE /account-transfers/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Помечает удалённым перевод и связанный с ним доход (если он есть). Если перевод был сделан из сохранённой записи, запись возвращается.

**Ответ** `200 OK`
```json
{ "success": true }
```

### Превратить запись в перевод

Превращает сохранённый расход или доход текущего счёта в перевод на `otherAccountId` или с него. Нужно быть участником обоих счетов и ни в одном не быть наблюдателем.

```http
GET /account-transfers/convert/preview?kind=expense&rowId=<id>&otherAccountId=<account-uuid>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Показывает, что произойдёт, ничего не записывая. `rowId` — серверный id или `clientId`. `blocker` — причина, по которой запись нельзя превратить, или `null`: `planned`, `debt`, `split`, `group`, `recurring`, `encrypted`, `private`, `linked`, `amount`. `losses` — что не перейдёт в перевод: `receipt`, `documents`, `items`, `tags`, `project`. `candidates` — встречные записи другого счёта с той же суммой и валютой в пределах трёх дней.

**Ответ** `200 OK`
```json
{
  "blocker": null,
  "losses": ["receipt"],
  "direction": "out",
  "amount": 500,
  "currencyCode": "PLN",
  "date": "2026-12-01",
  "candidates": [
    { "id": "uuid", "kind": "income", "date": "2026-12-02", "amount": 500, "currencyCode": "PLN", "description": null, "losses": [] }
  ]
}
```

```http
POST /account-transfers/convert
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "kind": "expense",
  "rowId": "expense-uuid",
  "otherAccountId": "other-account-uuid",
  "localId": "client-generated-uuid",
  "counterpartId": "income-uuid"
}
```

Помечает удалённой запись (и запись `counterpartId`, если она передана) и создаёт перевод; идемпотентно по `localId`. `otherCurrency` и `otherAmount` необязательны: без них и без встречной записи вторая сторона получает ту же сумму и валюту, а при другой валюте `otherAmount` нужен. Закрыто для viewer.

**Ответ** `201 Created` — перевод. Ошибки содержат `code`: `400` `CONVERT_BLOCKED`, `CONVERT_BAD_COUNTERPART`, `CONVERT_AMOUNT_REQUIRED`; `409` `CONVERT_ROW_GONE`.

```http
POST /account-transfers/:id/undo-conversion
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Удаляет перевод и возвращает записи, из которых он сделан. Закрыто для viewer. **Ответ** `201 Created` — `{ "success": true }`; `400` `NOT_A_CONVERSION` для обычного перевода.

---

## Инсайты

Работает с аккаунтом из заголовка `X-Account-Id` (без него — с аккаунтом пользователя по умолчанию). Маршруты с пометкой **Pro** на бесплатном тарифе отвечают `403` с `code: "TIER_REQUIRED"`; остальные бесплатны и доступны для чтения роли viewer.

### Получить инсайты

```http
GET /insights
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "anomalies": [
    {
      "categoryId": "uuid",
      "categoryName": "Развлечения",
      "currentAmount": 27000.00,
      "averageAmount": 12000.00,
      "percentageChange": 125,
      "period": "2024-01"
    }
  ],
  "predictions": [
    {
      "budgetId": "uuid",
      "budgetName": "Бюджет на еду",
      "estimatedExhaustionDate": "2024-01-25T09:00:00.000Z",
      "dailyBurnRate": 1302.00,
      "daysRemaining": 15,
      "projectedTotal": 39060.00,
      "currencyCode": "RUB"
    }
  ]
}
```

`anomalies` — категории, где траты хотя бы на 30% выше среднего за те же дни трёх предыдущих месяцев, в валюте отображения пользователя. `predictions` — все активные бюджеты с цифрами из их прогресса, в валюте самого бюджета; если бюджета хватает на период, `estimatedExhaustionDate` нет. Полностью зашифрованный аккаунт (уровень 2) получает пустые списки и `encryptionRestricted: true`.

### Получить Inflation Shield (щит от инфляции)

Прогнозирует цену каждого отслеживаемого товара на основе истории чеков и рекомендует, что **закупить впрок прямо сейчас**, пока цена не выросла, а также показывает, сколько щит уже **сэкономил**. Детерминированный расчёт (без затрат на AI). Ограничений по тарифу нет — доступно на бесплатном тарифе. Кешируется в Redis под ключом `shield:{accountId}:{baseCurrency}` с TTL 1 час.

```http
GET /insights/inflation-shield
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "baseCurrency": "PLN",
  "items": [
    {
      "canonicalName": "Кофе 500г",
      "monthlyChangePct": 6.4,
      "currentPrice": 24.99,
      "projectedPrice": 27.10,
      "quantity": 3,
      "projectedSaving": 3.17,
      "store": "Lidl",
      "currencyOriginal": "PLN",
      "affordableToday": true
    }
  ],
  "basketMonthlyForecastPct": 4.1,
  "totalProjectedSaving": 3.17,
  "savedSoFar": 12.40,
  "hasEnoughData": true,
  "fxApproximate": false,
  "computedAt": "2026-07-16T09:00:00Z"
}
```

`items[].projectedSaving` — это оценка по модели «наполовину пройденной линейной рампы»: `(projectedPrice − currentPrice) / 2 × quantity`, а не полный разрыв на конец горизонта. `store` — продавец последней покупки этого товара или `null`. `savedSoFar` — реализованная экономия, засчитанная при фактической покупке рекомендованного товара, просуммированная с конвертацией валют в `baseCurrency`. При `hasEnoughData: false` возвращается пустой массив `items` — ни у одного товара нет достаточной истории цен (по умолчанию не меньше 3 цен за срок не короче 14 дней). См. `docs/wiki/features/inflation-shield.md`.

**DTO** (`packages/shared-types/src/dto/insights.ts`): `InflationShieldResponse`, `ShieldItem`.

### Можно потратить сегодня (Safe-to-Spend)

```http
GET /insights/safe-to-spend
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Бесплатно (без гарда тарифа). Главное число на домашнем экране: `max(0, (walletBalance + expectedIncome − obligations − buffer) / daysRemaining)`, где obligations — подписки, регулярные расходы, платежи по планам и взносы на цели, до конца (финансового) месяца аккаунта или до следующего ожидаемого дохода — что наступит раньше. Кэшируется на 5 минут по аккаунту и валюте. `walletBalanceUnset: true` — начальный баланс ни разу не задавали, и кошелёк считается от нуля.

**Ответ** `200 OK` — `SafeToSpendResponse` (`packages/shared-types/src/dto/insights.ts`):
```json
{
  "baseCurrency": "PLN",
  "safeToSpendToday": 84.20,
  "projectedAvailable": 1010.40,
  "daysRemaining": 12,
  "horizonDate": "2026-09-30",
  "incomeInferred": false,
  "fxApproximate": false,
  "walletBalanceUnset": false,
  "breakdown": { "walletBalance": 2400, "expectedIncome": 0, "upcomingSubscriptions": 120, "upcomingRecurring": 800, "upcomingInstallments": 0, "goalContributions": 469.60, "buffer": 0 },
  "computedAt": "2026-09-19T10:00:00.000Z"
}
```

### Прогноз баланса

```http
GET /insights/cash-flow-forecast
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Баланс аккаунта на ближайшие 30 дней по дням, в валюте отображения пользователя: регулярный доход, подписки, регулярные и запланированные расходы, платежи по планам, взятые долги и обычный день прочих трат. Без AI. Кэшируется на 5 минут.

**Ответ** `200 OK` — `CashFlowForecastResponse`; в `days` 31 запись, первая — сегодня:
```json
{
  "baseCurrency": "PLN",
  "startBalance": 2400,
  "typicalDailySpend": 62.4,
  "spendingHistoryShort": false,
  "days": [ { "date": "2026-12-01", "balance": 2400, "scheduled": 0 } ],
  "events": [ { "date": "2026-12-05", "kind": "subscription", "label": "Netflix", "amount": -43 } ],
  "lowest": { "date": "2026-12-31", "balance": 485 },
  "endBalance": 485,
  "fxApproximate": false,
  "walletBalanceUnset": false,
  "irregularDailyIncome": 0,
  "expectedInflows": [],
  "computedAt": "2026-12-01T10:00:00.000Z"
}
```

`kind` события — `income`, `subscription`, `recurring`, `planned`, `installment` или `debt`. `expectedInflows` (деньги, которые должны пользователю, `kind: "owed"`) и `irregularDailyIncome` приходят отдельно и в `days` не входят. Если истории меньше 14 дней, `spendingHistoryShort` равен `true`, а `typicalDailySpend` — 0. Аккаунт с шифрованием уровня 2 получает только `encryptionRestricted: true` и `baseCurrency`. См. `docs/wiki/features/cash-flow-forecast.md`.

### Список счетов к оплате

```http
GET /insights/bills-checklist
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Что осталось оплатить в текущем финансовом месяце аккаунта: подписки и регулярные расходы (кроме еженедельных), платежи по планам и взятые долги, включая просроченные долги прошлых месяцев. `status` — `paid`, `due` или `overdue`; `source` — `subscription`, `recurring`, `installment` или `debt`.

**Ответ** `200 OK` — `BillsChecklistResponse`:
```json
{
  "baseCurrency": "PLN",
  "periodStart": "2026-12-01",
  "periodEnd": "2026-12-31",
  "items": [
    {
      "key": "sub:uuid:2026-12-05",
      "source": "subscription",
      "label": "Netflix",
      "dueDate": "2026-12-05",
      "amount": 43,
      "status": "due",
      "route": "/subscriptions"
    }
  ],
  "totalRemaining": 43,
  "paidCount": 0,
  "dueCount": 1,
  "fxApproximate": false
}
```

В элементе также могут быть `paidExpenseId`, `suggestedExpenseId` (вероятный платёж, который не отмечен как оплата), `link` (расход, похожий на платёж по плану) и `recordPrefill` (чем заполнить форму при записи регулярного счёта). При шифровании уровня 2 приходят только `encryptionRestricted: true` и `baseCurrency`. См. `docs/wiki/features/bills-checklist.md`.

### Обязательные и необязательные траты

```http
GET /insights/needs-wants?months=6
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Траты по календарным месяцам, разделённые на обязательные, необязательные и неразмеченные. `months` по умолчанию 6, ограничивается диапазоном 1–12. `categories` относится к текущему месяцу; `source` показывает, откуда взялась метка (`user`, `default`, `inherited`, `none`). Метка задаётся полем `spendingNature` в `PATCH /categories/:id`.

**Ответ** `200 OK` — `NeedsWantsResponse`:
```json
{
  "baseCurrency": "PLN",
  "months": [ { "month": "2026-12", "essential": 2100, "flexible": 900, "unsorted": 50 } ],
  "current": { "essential": 2100, "flexible": 900, "unsorted": 50, "essentialPct": 70 },
  "categories": [
    { "categoryId": "uuid", "name": "Продукты", "icon": "cart", "nature": "essential", "source": "default", "amount": 1400 }
  ],
  "fxApproximate": false
}
```

При шифровании уровня 2 приходят только `encryptionRestricted: true` и `baseCurrency`. См. `docs/wiki/features/needs-wants-split.md`.

### Контекстные подсказки

```http
GET /insights/hints?from=2026-12-01&to=2026-12-31&exclude=<account-id>,<account-id>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Данные для небольших подсказок в приложении; считаются без AI и кэшируются на 10 минут: похожие категории, ежемесячные списания, не заведённые как подписки, категории без использования полгода, расход и доход, похожие на один перевод между своими счетами, продавцы, которых обычно записывают на другой счёт. `from` и `to` влияют только на `otherAccountsActive`; без них он равен `false`. `exclude` — счета, исключённые из общего вида по всем счетам. У зашифрованного аккаунта (уровень 1 или 2) списки пустые.

**Ответ** `200 OK` — `ContextHintsResponse` (`packages/shared-types/src/dto/hints.ts`):
```json
{
  "accountId": "uuid",
  "similarCategories": [
    { "sourceId": "uuid", "targetId": "uuid", "reason": "sharedMerchants", "sharedMerchants": ["Lidl"] }
  ],
  "recurringCandidates": [],
  "unusedCategories": [ { "categoryId": "uuid", "type": "expense", "lastUsedAt": null } ],
  "otherAccountsActive": false,
  "mirrorPairs": [],
  "otherAccountMerchants": [],
  "currentAccountHasTransactions": true,
  "otherAccountsHaveTransactions": true
}
```

См. `docs/wiki/features/context-hints.md`.

### Финансовые итоги года (Wrapped)

```http
GET /insights/wrapped?year=2026
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Бесплатно. Колода карточек «итоги года», собранная из существующих данных; `year` вне диапазона `[2000, текущий год]` заменяется текущим годом. С параметром `month` (`1`–`12`) колода охватывает финансовый месяц аккаунта, который начинается в этом месяце; будущий или неверный месяц заменяется текущим. Включаются только карточки с данными; `hasEnoughData: false` с пустыми `cards` — если записей меньше 5 или аккаунт tier-2 зашифрован. Кэшируется на 1 час.

**Ответ** `200 OK` — `WrappedResponse`: `{ "year", "month"?, "periodStart"?, "periodEnd"?, "baseCurrency", "generatedAt", "hasEnoughData", "fxApproximate", "cards": WrappedCard[] }`, где каждая карточка — размеченное объединение по `type` (`intro`, `total_tracked`, `top_merchant`, `biggest_month`, `top_category`, `category_mix`, `receipts_scanned`, `savings`, `personal_inflation`, `streak`, `outro`; только в месячной колоде: `biggest_purchase`, `busiest_weekday`, `vs_last_month`). См. `docs/wiki/features/financial-wrapped.md`.

### Реальная зарплата

«Поспевает ли моя прибавка за тем, что реально можно купить на мои деньги»: подтверждённый доход-зарплата пользователя (12 месяцев против предыдущих 12) против персональной инфляции из официальных данных Eurostat HICP и собственного индекса цен по чекам, взвешенной по его тратам в разделах COICOP. Всё бесплатно, кроме PDF-справки. Подробности: `docs/wiki/features/real-salary.md`; типы: `packages/shared-types/src/dto/real-salary.ts`.

```http
GET /insights/real-salary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `RealSalaryResponse`:
```json
{
  "status": "ready",
  "baseCurrency": "PLN",
  "country": "PL",
  "countryGuessed": false,
  "dataMonth": "2026-08",
  "nominalChangePct": 6.0,
  "personalInflationPct": 4.8,
  "realChangePct": 1.1,
  "requiredRaisePct": 4.8,
  "breakdown": [ { "division": "CP01", "weight": 0.31, "ratePct": 5.2, "source": "receipts" } ],
  "topDrivers": ["CP01", "CP04"],
  "fxApproximate": false,
  "computedAt": "2026-09-27T10:00:00.000Z"
}
```

`status`, отличный от `ready` (`no_salary_confirmed`, `salary_history_short`, `spend_under_3_months`, `no_inflation_source`, `encrypted`), означает, что показатели `null`/пусты и клиент показывает соответствующий шаг настройки.

```http
GET /insights/real-salary/profile
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `{ "profile": { "salaryKey": "string-or-null", "manualPreviousMonthly": null }, "candidates": [ { "key", "categoryId", "categoryName", "descriptionKey", "currencyCode", "typicalAmount", "occurrences" } ] }` — сохранённый выбор и найденные серии доходов, похожие на зарплату, из которых можно выбрать.

```http
PUT /insights/real-salary/profile
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "salaryKey": "<candidate key>", "manualPreviousMonthly": 7200 }
```

Закрыто для viewer. `manualPreviousMonthly` — месячная зарплата год назад в валюте самой зарплаты, когда истории не хватает. Оба поля могут быть `null`. **Ответ** `200 OK` — сохранённый профиль.

```http
GET /insights/real-salary/categories
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `[{ "id", "name", "icon", "coicopDivision", "spend", "spendCurrency" }]`: категории расходов аккаунта, траты по ним за последние 12 месяцев и ценовая группа COICOP, с весом которой учитывается каждая (меняется полем `coicopDivision` в `PATCH /categories/:id`).

```http
POST /insights/real-salary/brief?lang=pl
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Pro.** Возвращает одностраничный PDF (`Content-Type: application/pdf`, `Content-Disposition: attachment; filename="real-salary-YYYY-MM-DD.pdf"`). `409` с `{ "message", "status" }`, если показатель не `ready`.

### Fat Finder

```http
POST /insights/fat-finder
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "month": 9, "year": 2026, "language": "ru", "forceRegenerate": false }
```

**Pro.** AI-аудит трат за месяц; типы находок — `subscription`, `recurring_splurge`, `large_one_off`, `category_excess`, `service_overuse`. Все поля необязательны (по умолчанию — текущий месяц; месяц — финансовый месяц аккаунта). Отчёт кэшируется на 30 дней, `forceRegenerate` обходит кэш. Считается и подписывается в `user.currencyCode`, а не в валюте какой-либо строки. **Ответ** `201 Created` — `FatFinderResponse` (`packages/shared-types/src/dto/fat-finder.ts`).

---

## Закрытие месяца

Список пробелов в данных текущего месяца. Работает с аккаунтом из заголовка `X-Account-Id`. См. `docs/wiki/features/month-end-close-out.md`.

### Получить список закрытия месяца

```http
GET /close-out
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Охватывает текущий финансовый месяц аккаунта. `uncategorized` — число расходов без категории; `duplicates` — число групп с одинаковыми датой, суммой, валютой, продавцом и описанием (сами группы в `duplicateGroups`); `recurring_missing` — число регулярных счетов, ещё не оплаченных по [списку счетов](#список-счетов-к-оплате) (сами счета в `missingRecurring`, в том же виде). В последний день `daysLeft` равен 0.

**Ответ** `200 OK` — `CloseOutChecklist` (`packages/shared-types/src/dto/close-out.ts`):
```json
{
  "periodStart": "2026-12-01",
  "periodEnd": "2026-12-31",
  "daysLeft": 2,
  "steps": [
    { "key": "uncategorized", "count": 3 },
    { "key": "duplicates", "count": 1 },
    { "key": "recurring_missing", "count": 0 }
  ],
  "duplicateGroups": [
    {
      "key": "closeout-dup:<hash>",
      "label": "Lidl",
      "date": "2026-12-20",
      "amount": 42.5,
      "currencyCode": "PLN",
      "items": [
        { "expenseId": "uuid", "authorName": "Анна", "createdAt": "2026-12-20T10:00:00.000Z" },
        { "expenseId": "uuid", "authorName": "Анна", "createdAt": "2026-12-20T10:01:00.000Z" }
      ]
    }
  ],
  "missingRecurring": [],
  "hasWork": true
}
```

### Оставить похожие записи

```http
POST /close-out/keep-duplicates
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "expenseIds": ["uuid", "uuid"] }
```

Отмечает для всего аккаунта, что записи группы — разные покупки, и группа больше не показывается. От 2 до 200 серверных id расходов; `400`, если какой-то из них не из этого аккаунта. Закрыто для viewer.

**Ответ** `204 No Content`

`CloseOutCron` запускается ежедневно (`30 9 * * *`) и за два дня до конца периода отправляет один пуш `month_end_closeout` пользователям, у которых в аккаунте по умолчанию остались недоделки. Пуш можно отключить (`notifyMonthEndCloseout`).

---

## Список желаний

Покупки, отложенные на время раздумий. Список личный: каждый видит только свои записи, даже в общем аккаунте (`X-Account-Id`). Запись закрыта для viewer. См. `docs/wiki/features/wishlist-cooling-off.md`.

### Получить список желаний

```http
GET /wishlist
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Открытые записи (`WAITING` или `READY`), сначала ближайшие по сроку, до 100. `affordability` — можно ли купить это сейчас, или `null`, если посчитать не удалось. `savedByWaiting` — сумма цен записей, от которых отказались, по валютам.

**Ответ** `200 OK` — `WishlistSummary` (`packages/shared-types/src/entities/wishlist.ts`):
```json
{
  "items": [
    {
      "id": "id",
      "accountId": "uuid",
      "name": "Наушники",
      "price": 899,
      "currency": "PLN",
      "url": "https://example.com/item",
      "waitHours": 168,
      "remindAt": "2026-12-08T10:00:00.000Z",
      "status": "WAITING",
      "createdAt": "2026-12-01T10:00:00.000Z",
      "affordability": {
        "affordable": true,
        "amount": 899,
        "currencyCode": "PLN",
        "safeToSpendToday": 84.2,
        "amountInBase": 899,
        "reasonCode": "within_available_tight",
        "baseCurrency": "PLN"
      }
    }
  ],
  "savedByWaiting": { "PLN": 1250 },
  "droppedCount": 4
}
```

### Добавить желание

```http
POST /wishlist
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "Наушники",
  "price": 899,
  "currency": "PLN",
  "url": "https://example.com/item",
  "waitHours": 168
}
```

`name` — до 200 символов, `price` — больше 0, `waitHours` — от 1 до 8760. `url` необязателен (`http` или `https`).

**Ответ** `201 Created` — запись без `affordability`.

### Принять решение

| Метод и путь | Действие |
|--------------|----------|
| `POST /wishlist/:id/buy` | Ставит статус `BOUGHT`; расход не создаётся. `201` с записью |
| `POST /wishlist/:id/drop` | Ставит статус `DROPPED`; цена попадает в `savedByWaiting`. `201` с записью |
| `DELETE /wishlist/:id` | Удаляет запись насовсем. `204 No Content` |

`404` — запись принадлежит не вам; `409` — `buy` или `drop` для записи, по которой решение уже принято.

`WishlistCron` запускается раз в час (`5 * * * *`): запись, срок которой истёк, становится `READY`, и её владелец получает один пуш.

---

## AI Инсайты

**Pro** (на бесплатном тарифе — `403` с `code: "TIER_REQUIRED"`). Работает с аккаунтом из заголовка `X-Account-Id`. Новый ответ расходует месячный лимит AI, ответ из кэша — нет.

### Получить AI-сгенерированные инсайты

```http
GET /insights/ai-charts?language=ru
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `language` | string | Код языка ответа (en, ru, de, es, fr, pl, ua, be, nl, pt, br); для остальных ответ на английском |

**Ответ** `200 OK`
```json
{
  "insights": [
    {
      "id": "uuid",
      "insightType": "anomaly_spike",
      "title": "Всплеск расходов на еду",
      "description": "Расходы на еду выросли на 45% по сравнению со средним за 3 месяца.",
      "severity": "warning",
      "chartConfig": {
        "chartType": "bar",
        "title": "Сравнение расходов на еду",
        "data": [
          { "label": "Среднее", "value": 12000, "color": "#4ECDC4" },
          { "label": "Этот месяц", "value": 17400, "color": "#E74C3C" }
        ]
      },
      "actionSuggestion": "Рекомендуем установить бюджет для этой категории.",
      "generatedAt": "2026-02-10T12:00:00Z"
    }
  ],
  "generatedAt": "2026-02-10T12:00:00Z",
  "periodStart": "2026-02-01T00:00:00Z",
  "periodEnd": "2026-02-28T00:00:00Z"
}
```

**Примечание:** Охватывает текущий календарный месяц, до 5 инсайтов. `insightType` — `anomaly_spike`, `category_comparison`, `trend_change`, `budget_burndown` или `savings_opportunity`; `severity` — `info`, `warning` или `critical`. Результаты кешируются на 24 часа для аккаунта, языка и валюты. Аккаунт с шифрованием уровня 2 получает пустой список и `encryptionRestricted: true`; список пуст и при неудачной генерации.

---

## История расходов

**Pro** (на бесплатном тарифе — `403` с `code: "TIER_REQUIRED"`). Работает с аккаунтом из заголовка `X-Account-Id`. Новый ответ расходует месячный лимит AI, ответ из кэша — нет.

### Сгенерировать историю расходов

```http
POST /insights/story
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "period": "month",
  "forceRegenerate": false,
  "language": "ru"
}
```

**Параметры тела**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `period` | string | `week` или `month` (по умолчанию `month`) |
| `forceRegenerate` | boolean | Принудительная регенерация (обходит 24ч кеш) |
| `language` | string | Код языка ответа |
| `month`, `year` | number | Месяц, в котором начинается период; нужны оба, по умолчанию текущий период |

История за месяц охватывает финансовый месяц аккаунта. Суммы пересчитываются в валюту отображения пользователя.

**Ответ** `201 Created`
```json
{
  "story": {
    "id": "uuid",
    "accountId": "uuid",
    "periodLabel": "Февраль 2026",
    "periodStart": "2026-02-01T00:00:00Z",
    "periodEnd": "2026-02-28T00:00:00Z",
    "blocks": [
      {
        "type": "hero_metric",
        "order": 1,
        "content": {
          "title": "Итого потрачено",
          "metrics": [{ "label": "Итого", "value": "75 045 ₽", "change": -12 }],
          "tone": "positive"
        }
      }
    ],
    "summary": "Отличный месяц! Вы потратили на 12% меньше, чем в прошлом.",
    "generatedAt": "2026-02-10T12:00:00Z"
  },
  "isStale": false
}
```

**Типы блоков:** `hero_metric`, `narrative_text`, `chart`, `comparison`, `callout`, `achievement`

`fxConverted` и `fxApproximate` добавляются, если суммы пересчитывались или были пропущены из-за неизвестного курса. Аккаунт с шифрованием уровня 2 получает историю без блоков и `encryptionRestricted: true`.

---

## Детализация аналитики

Работает с аккаунтом из заголовка `X-Account-Id` (без него — с аккаунтом пользователя по умолчанию).

### Получить данные детализации

```http
POST /analytics/drill-down
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "level": "year",
  "startDate": "2026-01-01",
  "endDate": "2026-12-31",
  "currencyCode": "PLN",
  "locale": "ru"
}
```

**Параметры тела**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `level` | string | `year` (суммы по месяцам), `month` (по неделям), `week` (по дням), `day` или `transactions` (сами расходы) |
| `parentId` | string | Необязателен; `id` открытой точки, возвращается в `breadcrumb`. Данные не фильтрует: период задают даты |
| `startDate` | ISO 8601 | Начало периода |
| `endDate` | ISO 8601 | Конец периода |
| `currencyCode` | string | Необязательный фильтр по валюте; без него суммы разных валют складываются без пересчёта |
| `locale` | string | Необязателен; язык названий месяцев и дней (по умолчанию `en-US`) |

**Ответ** `201 Created`
```json
{
  "chart": {
    "chartType": "bar",
    "title": "Monthly Spending",
    "data": [
      { "label": "янв.", "value": 72000, "id": "2026-01" },
      { "label": "февр.", "value": 58800, "id": "2026-02" }
    ],
    "drillDown": {
      "enabled": true,
      "currentLevel": "year",
      "nextLevel": "month"
    },
    "formatting": { "currencyCode": "PLN", "showValues": true }
  },
  "breadcrumb": [
    { "level": "year", "label": "2026" }
  ]
}
```

На уровнях `day` и `transactions` в ответе есть ещё `transactions` (`id`, `description`, `amount`, `date`, `categoryName`, `currencyCode`), сначала самые крупные, а график показывает первые 10. `title` всегда на английском. Аккаунт с шифрованием уровня 2 получает `encryptionRestricted: true` без данных.

---

## AI сервисы

Все маршруты `/ai/*` защищены `JwtAuthGuard + AccountContextGuard`. «С учётом AI» означает, что вызов стоит указанное число единиц AI, умноженное на коэффициент выбранной пользователем модели; сверх месячного лимита возвращается `403 Forbidden`. Поле тела, которого нет в описании, на маршрутах с проверкой тела отклоняется с `400`.

### Транскрипция аудио

```http
POST /ai/transcribe
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "audio": "<аудиофайл в base64>",
  "language": "ru"
}
```

`audio` обязательно, до 34 000 000 символов base64 (около 25 МБ звука); формат (m4a, wav, ogg, webm, mp3, flac) определяется по содержимому файла. `language` необязательно, до 10 символов. С учётом AI (`voice`, 1.0).

**Ответ** `201 Created`
```json
{
  "text": "Потратил полторы тысячи рублей на обед сегодня",
  "language": "ru",
  "duration": 3.5
}
```

### Парсинг расхода из текста

```http
POST /ai/parse-expense
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "text": "Потратил полторы тысячи рублей на обед сегодня в итальянском ресторане"
}
```

`text` обязательно, до 10 000 символов. С учётом AI (`parse`, 1.0).

**Ответ** `201 Created`
```json
{
  "amount": 1500.00,
  "currencyCode": "RUB",
  "description": "Обед в итальянском ресторане",
  "categoryId": "uuid",
  "categorySuggestion": "Еда и рестораны",
  "confidence": 0.92,
  "merchant": "Итальянский ресторан"
}
```

`amount` равно `0`, если сумма в тексте не названа; если не названа валюта, берётся валюта пользователя. Даты в ответе нет.

### Автокатегоризация расхода

```http
POST /ai/categorize
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "description": "Uber до аэропорта"
}
```

`description` обязательно, до 2000 символов; других полей маршрут не принимает. С учётом AI (`categorization`, 0.5).

**Ответ** `201 Created`
```json
{
  "categoryId": "uuid",
  "categoryName": "Транспорт",
  "confidence": 0.95
}
```

### Сканирование чека

Принимает изображение чека (камера/галерея), длинный чек, снятый по частям, или PDF-файл в кодировке base64. С учётом AI (`ocr`, 2.0 за каждое изображение).

```http
POST /ai/scan-receipt
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "imageBase64": "<файл в base64>",
  "userPrompt": "Разделить поровну между двумя людьми",
  "mimeType": "application/pdf"
}
```

**Параметры тела запроса**
| Параметр | Тип | Обязательный | Описание |
|----------|-----|--------------|----------|
| `imageBase64` | string | Одно из двух | Изображение или PDF в кодировке base64 |
| `images` | array | Одно из двух | 2–4 фотографии одного длинного чека, сверху вниз: `[{ "imageBase64", "mimeType"? }]`; только JPEG, PNG или WebP, без PDF. См. `docs/wiki/features/long-receipt.md` |
| `userPrompt` | string | Нет | Заметка для ИИ об этом чеке (макс. 300 символов). Воспринимается как пассивная аннотация, а не как инструкция. |
| `mimeType` | string | Нет | Укажите `application/pdf` для PDF; не указывайте для изображений |
| `password` | string | Нет | Пароль защищённого PDF (до 128 символов); не сохраняется |
| `communityBaseline` | boolean | Нет | Разрешить для `priceFindings` сравнение с ценой сообщества в том же магазине |

**Логика обработки PDF:**
- Текстовые PDF (например, электронные чеки, от 50 значимых символов) — текст извлекается и отправляется ИИ в текстовом виде (дешевле)
- Сканированные PDF — весь PDF-файл отправляется ИИ для визуального анализа

**Ошибки** `400`: `image_or_images` (переданы оба поля или ни одного), `parts_count`, `parts_empty`, `parts_with_pdf`, `parts_mime`, `PDF_PASSWORD_REQUIRED`, `PDF_PASSWORD_INCORRECT`. Единицы AI за запрос, отклонённый с одним из этих кодов, возвращаются.

**Ответ** `201 Created`
```json
{
  "amount": 548.00,
  "discountAmount": null,
  "depositAmount": null,
  "paymentMethod": "card",
  "paymentCard": "Visa •1234",
  "currencyCode": "RUB",
  "description": "Перекрёсток (2 позиции)",
  "categoryId": "uuid",
  "categorySuggestion": "Продукты",
  "merchant": "Перекрёсток",
  "date": "2024-01-15",
  "confidence": 0.88,
  "receiptItems": [
    { "description": "Яблоки органические", "canonicalName": "Яблоки органические", "quantity": 1, "unitPrice": 299.00, "totalPrice": 299.00 },
    { "description": "Миндальное молоко", "canonicalName": "Миндальное молоко", "quantity": 1, "unitPrice": 249.00, "totalPrice": 249.00 }
  ],
  "location": { "lat": 55.7558, "lng": 37.6173, "name": "ул. Тверская 1, Москва" },
  "priceFindings": [],
  "categorySplits": [],
  "fuel": null,
  "documentKind": null,
  "fingerprint": "<sha-256 hex>",
  "possibleDuplicate": null
}
```

- `paymentMethod` — `cash`, `card`, `transfer`, `other` или `null`, если в чеке это не указано; `paymentCard` бывает только при `card`.
- В `receiptItems[]` могут быть ещё `lineDiscount` (скидка на эту позицию, уже входит в `discountAmount`), `categoryId` и `categoryName`. См. `docs/wiki/features/receipt-line-discounts.md`.
- `categorySplits` — есть всегда, пустой, если делить нечего: `[{ "categoryId", "categoryName", "amount", "percentage", "itemIndexes" }]`; `categoryId` равен `null` для категории, которой ещё нет. См. `docs/wiki/features/receipt-category-split.md`.
- `fuel` — `{ "litres", "pricePerLitre", "fuelType" }` для чека с заправки, если цифры сходятся, иначе `null`.
- `documentKind` — `utility_bill` или `payment_plan`, если документ не чек из магазина, иначе `null`.
- `fingerprint` — SHA-256 от base64-текста файла; передайте его при создании расхода. `possibleDuplicate` — совпадение из раздела **Проверка дубликата чека** или `null`.
- `scanAttestation` — подписанный сервером токен, есть только у сканов, которые подходят для карты цен сообщества; передайте его при создании расхода.

**`location`** — геокодированные координаты магазина, полученные по адресу, напечатанному на чеке, или `null`, если адрес отсутствует либо не удалось определить. Сервер извлекает адрес магазина (точки продажи), игнорируя юридический адрес продавца, и геокодирует его через OpenStreetMap/Nominatim (структурированный запрос, результаты кэшируются). Клиент прикрепляет этот `location` при создании расхода. Геокодирование fail-silent: сбой поиска никогда не блокирует сканирование чека.

**`priceFindings`** (проверка цен по чеку) — позиции этого чека, которые стоят заметно дороже собственной **медианной** цены пользователя за этот же товар в этом же магазине за последние 12 недель. **Поле присутствует всегда и никогда не опускается; пустой массив означает, что сообщать не о чем.** Каждый элемент:

```json
{
  "canonicalName": "Mleko Łaciate 3,2% 1L",
  "merchant": "Biedronka",
  "currencyCode": "PLN",
  "paidUnitPrice": 5.49,
  "baselineUnitPrice": 4.29,
  "quantity": 2,
  "changePct": 28.0,
  "overpaidAmount": 2.40,
  "source": "personal",
  "confidence": "high"
}
```

`baselineUnitPrice` — медиана предыдущих покупок пользователя (`source: "personal"`) либо, если в запросе передано `communityBaseline: true`, а своей истории мало, цена сообщества в том же магазине (`source: "community"`, всегда с `confidence: "low"`). В остальных случаях `confidence` равен `"low"`, когда база опирается ровно на минимальные 2 предыдущие покупки, и `"high"` — от 3 и более; клиент показывает предупреждение «на основе только двух предыдущих покупок» именно для находок с `"low"`. Сообщается не более 5 позиций. `overpaidAmount = (paidUnitPrice − baselineUnitPrice) × quantity`. Сравнение выполняется **только для того же товара, в том же магазине, в той же валюте** — оно никогда не конвертируется и не сравнивается между магазинами или валютами, а рост цены выше настроенного предела отбрасывается как «вероятно, другой товар», а не сообщается (см. `RECEIPT_CHECK_MAX_RISE_PCT` в [ARCHITECTURE.md](./ARCHITECTURE.md#проверка-цен-по-чеку)). Это детерминированная арифметика, а не вызов ИИ, и она никогда не подразумевает, что пользователя обманули или что скидку не применили намеренно — только то, что позиция стоит дороже обычного и её стоит проверить.

### Поиск по адресу (геокодирование)

Прямое геокодирование введённого запроса в список кандидатов для пикера локации расхода. Бесплатно (не вызов OpenAI — без учёта AI-стоимости).

```http
GET /ai/geocode/search?q=Biedronka%20Gdańsk&lat=54.35&lng=18.65
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `q` | string | Текст поиска (обязателен; запрос короче 3 символов возвращает `[]`) |
| `lat` | number | Опционально. Широта пользователя — смещает результаты ближе к его позиции |
| `lng` | number | Опционально. Долгота пользователя — смещает результаты ближе к его позиции |

**Ответ** `200 OK`
```json
{
  "results": [
    { "lat": 54.3597, "lng": 18.5842, "name": "Biedronka, Piecewska, Gdańsk, Polska" },
    { "lat": 54.3190, "lng": 18.5824, "name": "Biedronka, Kazimierza Porębskiego, Gdańsk, Polska" }
  ]
}
```

До 5 кандидатов из OpenStreetMap/Nominatim. Запрос короче 3 символов или любой сбой поиска возвращает `{ "results": [] }` (fail-silent). Результаты кэшируются в Redis (1 ч).

**Смещение по близости:** когда переданы `lat` и `lng` (и они не `0,0`), поиск смещается к окну ~150 км вокруг этой точки (`bounded=0`, поэтому дальние совпадения всё равно возвращаются, если рядом ничего нет), а полученные кандидаты пересортировываются по расстоянию до точки перед обрезкой до 5. Округлённая точка входит в ключ кэша Redis, поэтому результаты кэшируются по местоположению. Без `lat`/`lng` поведение не меняется (обратно совместимо).

### Подсказки тегов

```http
GET /ai/suggest-tags
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `description` | string | Описание расхода (обязательно) |
| `merchant` | string | Название продавца (опционально) |

**Ответ** `200 OK`
```json
{
  "tags": [
    {
      "name": "деловой-обед",
      "confidence": 0.92,
      "source": "history",
      "existingTagId": "uuid"
    },
    {
      "name": "встреча-с-клиентом",
      "confidence": 0.78,
      "source": "ai"
    }
  ]
}
```

До 5 тегов. У тега, которого ещё нет, поле `existingTagId` отсутствует.

**Стоимость AI**: 0.5 единиц за вызов (`tag_suggestion`), независимо от источника ответа

**Значения source**: `history` (из похожих прошлых расходов), `embedding` (существующие теги, близкие по смыслу), `ai` (сгенерировано моделью)

### Подсказка проекта

```http
POST /ai/suggest-project
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "description": "Краска для стен кухни",
  "date": "2026-02-10",
  "locationName": "Леруа Мерлен"
}
```

**Ответ** `201 Created`
```json
{
  "projectId": "uuid",
  "projectName": "Ремонт кухни",
  "confidence": 0.88
}
```

`description` (до 2000 символов) и `date` (ISO 8601) обязательны, `locationName` (до 500) необязательно. Проект сначала ищется по датам и названию, затем по близости смысла, затем моделью. Возвращает `null`, если подходящий проект не найден (ответ модели с confidence ниже 0.6 отбрасывается).

**Стоимость AI**: 0.5 единиц (`project_suggestion`)

### Чат с AI ассистентом

Общайтесь с AI ассистентом для получения финансовых советов и **выполнения действий** — создания расходов, бюджетов или запроса данных.

```http
POST /ai/chat
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "conversationId": "uuid",
  "message": "Сколько я потратил на еду в этом месяце?"
}
```

**Параметры тела запроса**
| Параметр | Тип | Обязательный | Описание |
|----------|-----|--------------|----------|
| `message` | string | Да | До 10 000 символов |
| `conversationId` | string | Нет | Продолжить этот разговор; без него начинается новый |
| `mentions` | array | Нет | Упомянутые участники аккаунта, `[{ "userId" }]`, не более 50 |
| `isShared` | boolean | Нет | Сделать новый разговор видимым всему аккаунту |

С учётом AI (`chat`, 1.0). Каждый ответ содержит ещё `aiResponded`, `userMessageId`, `userMessageCreatedAt`, а если ассистент ответил — `assistantMessageId` и `assistantCreatedAt`. Упоминание другого участника в общем разговоре отправляет ему уведомление, а AI молчит (`aiResponded: false`, пустой `message`). В полностью зашифрованном (tier-2) аккаунте сообщение не доходит до модели: `aiResponded: false`, `encryptionRestricted: true`. Если записать что-то просит viewer, в `message` приходит отказ: у него доступ только для чтения. См. `docs/wiki/features/chat-architecture.md`.

**Ответ (Запрос)** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "В этом месяце вы потратили 20 550 ₽ на категорию \"Еда и рестораны\", что составляет 68% от вашего бюджета в 30 000 ₽. До конца месяца осталось 9 450 ₽ на 15 дней."
}
```

**Ответ (Требуется действие — Запись)** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "Я хочу добавить расход 20.00 PLN на продукты. Пожалуйста, подтвердите или отмените это действие.",
  "pendingAction": {
    "id": "action-uuid",
    "actionType": "create_expense",
    "data": {
      "amount": 20,
      "currencyCode": "PLN",
      "description": "продукты",
      "categoryName": "Покупки",
      "date": "2026-02-21"
    },
    "displaySummary": "добавить расход 20.00 PLN на \"продукты\" [Покупки]"
  }
}
```

**Ответ (Действие выполнено — Чтение)** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "Вот ваши расходы за прошлую неделю...",
  "actionResult": {
    "actionType": "get_expenses",
    "success": true,
    "data": {
      "expenses": [...],
      "total": 245.50
    }
  }
}
```

**AI функции** (схемы: `apps/api/src/modules/ai/services/ai-tool-schemas.ts`)

Запись, требуют подтверждения:
- `create_expense` — Создать расход
- `create_expenses` — Создать несколько расходов из одного сообщения. См. `docs/wiki/features/chat-multiple-expenses.md`
- `create_income` — Создать доход
- `create_budget` — Создать бюджет
- `create_category` — Создать категорию расходов/доходов
- `create_debt` — Создать запись о долге (я одолжил / мне одолжили)
- `record_debt_repayment` — Зафиксировать погашение долга
- `update_goal_balance` — Обновить текущий баланс сберегательной цели
- `undo_last_action` — Отменить последнюю запись, сделанную в этом разговоре за последние 15 минут. См. `docs/wiki/features/chat-undo-last-action.md`

Выполняются сразу:
- `get_expenses` — Запросить расходы; поддерживает необязательный параметр `descriptionKeyword` для семантического поиска по товарам/позициям чека, например «сколько я потратил на пиво», и фильтры по категории, способу оплаты и карте
- `get_budget_status` — Запросить статус бюджетов
- `get_category_breakdown` — Запросить расходы по категориям
- `get_debt_summary` — Запросить долги с остатками
- `check_affordability` — «Оракул доступности»: детерминированный вердикт «по карману / не по карману» от движка Safe-to-Spend
- `add_to_shopping_list` / `remove_from_shopping_list` — Добавить товары в список покупок или убрать их
- `get_shopping_suggestions` — Что заканчивается, и текущие скидки на регулярные покупки
- `get_inflation_shield` — Рекомендации «что закупить впрок сейчас» и реализованная экономия от движка Inflation Shield
- `get_deposit_total` / `get_discount_total` — Оплаченные залоги и полученные скидки за период
- `get_utility_bills` — Счета за коммунальные услуги и показания счётчиков. См. `docs/wiki/features/utility-bill-readings.md`
- `show_chart` — Готовый график, боты присылают его картинкой
- `draw_chart` — График по вопросу пользователя. См. `docs/wiki/features/adhoc-charts.md`
- `show_receipt` — Сохранённый чек. См. `docs/wiki/features/chat-show-receipt.md`
- `search_help` — Поиск по справке приложения

**Определение языка:**
AI отвечает на языке сообщения. Язык определяется по самому сообщению; если этого мало — по языку приложения, затем по истории разговора. Поддерживаются все языки приложения.

---

### Подтвердить действие в чате

Подтверждение ожидающего действия записи (одной из функций, отмеченных выше как требующие подтверждения; остальные выполняются сразу и не проходят через этот эндпоинт). Нужна роль `editor` или выше. С учётом AI (`chat`, 0.5).

```http
POST /ai/chat/confirm
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "conversationId": "uuid",
  "actionId": "action-uuid"
}
```

Для `create_expenses` в теле можно передать ещё `skipIndexes` (номера строк, которые нужно пропустить) и `amountOverrides` (номер строки → исправленная сумма); не более 10 строк.

**Ответ** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "Расход успешно создан: 20.00 PLN на продукты.",
  "actionResult": {
    "actionType": "create_expense",
    "success": true,
    "data": {
      "id": "expense-uuid",
      "amount": 20,
      "currencyCode": "PLN",
      "description": "продукты",
      "category": "Покупки",
      "date": "2026-02-21"
    }
  }
}
```

В ответе есть ещё `assistantMessageId` и `assistantCreatedAt`. Ожидающее действие действительно 30 минут. **Ошибки:** `404` — не найдено или истекло; `400` — не выбрано ни одной строки; `403` — роль viewer или `ACCOUNT_ARCHIVED`.

---

### Отклонить действие в чате

Отклонение ожидающего действия записи.

```http
POST /ai/chat/reject
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "conversationId": "uuid",
  "actionId": "action-uuid",
  "reason": "Передумал"
}
```

`reason` необязательно, до 500 символов. Квоту AI не расходует. В ответе есть ещё `assistantMessageId` и `assistantCreatedAt`.

**Ответ** `201 Created`
```json
{
  "conversationId": "uuid",
  "message": "Действие отменено. Я не буду создавать этот расход."
}
```

**Примечание:** `confirm`/`reject` привязаны к пользователю, инициировавшему ожидающее действие — только отправитель, создавший `pendingAction`, может подтвердить или отклонить его, и только в рамках своего аккаунта.

---

### Список разговоров чата

Возвращает закреплённые разговоры вызывающего пользователя (без ограничения по количеству — включены все закреплённые разговоры, независимо от давности), а за ними — до 20 последних по времени обновления незакреплённых разговоров; разговор, уже вошедший в закреплённую группу, повторно не выводится. Обе группы отсортированы по `updatedAt` по убыванию. Привязано к аккаунту: разговор виден, когда `accountId` совпадает с заголовком `X-Account-Id` **И** (`isShared` равно true **ИЛИ** разговор создан вызывающим пользователем).

```http
GET /ai/chat/conversations
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
[
  {
    "id": "conversation-uuid",
    "title": "Расходы на еду в этом месяце",
    "isShared": false,
    "isOwner": true,
    "isPinned": true,
    "createdAt": "2026-05-20T14:00:00Z",
    "updatedAt": "2026-05-20T14:30:00Z"
  }
]
```

---

### Получить сообщения разговора

Возвращает последние 50 сообщений (только роли user + assistant) для разговора. Тот же предикат доступа, что и для списка разговоров.

```http
GET /ai/chat/conversations/:id/messages
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
[
  {
    "id": "message-uuid",
    "conversationId": "conversation-uuid",
    "role": "user",
    "content": "Сколько я потратил на еду в этом месяце?",
    "senderUserId": "user-uuid",
    "senderName": "John",
    "mentionedUserIds": [],
    "tokensUsed": null,
    "createdAt": "2026-05-20T14:30:00Z"
  },
  {
    "id": "message-uuid",
    "conversationId": "conversation-uuid",
    "role": "assistant",
    "content": "В этом месяце вы потратили 20 550 ₽ на категорию \"Еда и рестораны\".",
    "senderUserId": null,
    "senderName": null,
    "mentionedUserIds": [],
    "tokensUsed": 512,
    "createdAt": "2026-05-20T14:30:02Z"
  }
]
```

---

### Опрос разговора

Возвращает сообщения новее метки времени `since` и обновляет маркер присутствия вызывающего пользователя в Redis для разговора (TTL 45с). Используется мобильным клиентом для живого обновления активного общего разговора (опрос каждые ~4с).

```http
GET /ai/chat/conversations/:id/poll?since=2026-05-20T14:30:00Z
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `since` | ISO 8601 | Вернуть только сообщения, созданные после этой метки времени (опционально) |

**Ответ** `200 OK` — простой массив, от старых к новым, до 50 сообщений:
```json
[
  {
    "id": "message-uuid",
    "conversationId": "conversation-uuid",
    "role": "user",
    "content": "@John можешь проверить это?",
    "senderUserId": "user-uuid",
    "senderName": "Anna",
    "mentionedUserIds": ["user-uuid"],
    "tokensUsed": null,
    "createdAt": "2026-05-20T14:31:00Z"
  }
]
```

---

### Переключить общий доступ к разговору

Помечает разговор как общий (виден всем участникам аккаунта) или приватный (только для создателя). **Только создатель** — любой участник аккаунта может открыть/закрыть общий доступ к разговору, **который он создал**; эндпоинт проверяет `conversation.userId === вызывающий`, а не роль в аккаунте, поэтому изменить флаг общего доступа к чужому разговору нельзя — даже владельцу (`owner`) аккаунта. Возвращает `403 Forbidden`, если вызывающий не является создателем.

```http
PATCH /ai/chat/conversations/:id/shared
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "isShared": true
}
```

**Ответ** `200 OK`
```json
{
  "id": "conversation-uuid",
  "isShared": true
}
```

---

### Переименовать разговор

Переименовывает разговор. **Только создатель** — проверка в том же порядке, что и для общего доступа: сначала разговор ищется по `{ id, accountId }` — идентификатор разговора из чужого аккаунта вернёт `404 Not Found`, а не `403`, так что существование разговора никогда не раскрывается за пределами аккаунта, — и только затем проверяется `conversation.userId !== вызывающий`, что даёт `403 Forbidden`. При записи `updatedAt` явно устанавливается в текущее значение самого разговора: `@updatedAt` в Prisma автоматически обновляет поле только тогда, когда оно ОТСУТСТВУЕТ в переданных данных, поэтому без этого переименование поднимало бы разговор на верх и списка разговоров, и закреплённого порядка. Без `ViewerBlockGuard`, как и `/shared`.

```http
PATCH /ai/chat/conversations/:id/title
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "title": "Продукты на этой неделе"
}
```

`title` обязателен, не может быть пустым, максимум 100 символов.

**Ответ** `200 OK`
```json
{
  "id": "conversation-uuid",
  "title": "Продукты на этой неделе"
}
```

---

### Удалить разговор

Полностью удаляет разговор — без флага мягкого удаления, без возможности отмены. Тот же предикат и тот же порядок проверки, что и при переименовании: `404`, если разговор не принадлежит аккаунту вызывающего, `403`, если вызывающий не является его создателем. Вместе с разговором удаляются его сообщения и закрепления всех участников на нём (`ChatMessage.conversation` и `ChatConversationPin.conversation` — оба с `onDelete: Cascade`). Удалить разговор, который один из чат-ботов (Telegram/WhatsApp/Slack) всё ещё хранит в своём пользовательском состоянии, безопасно: `chat()` самовосстанавливается при неразрешимом `conversationId`, незаметно начиная новый разговор. Без `ViewerBlockGuard`, как и `/shared`.

```http
DELETE /ai/chat/conversations/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `204 No Content`

---

### Закрепить или открепить разговор

Закрепляет или открепляет разговор только для **вызывающего пользователя** — это персональная настройка каждого участника, а не свойство самого разговора. В отличие от переименования, удаления и переключения общего доступа, здесь **нет проверки на создателя**: проверяется видимость для чтения — `accountId` совпадает с заголовком **И** (`isShared` равно true **ИЛИ** разговор создан вызывающим пользователем) — тот же предикат, что использует `GET /ai/chat/conversations`, а не привязанный к создателю поиск `/shared`. Это сделано намеренно: участнику, который читает общий разговор совладельца, тоже нужен способ его закрепить, а использование здесь поиска, привязанного к создателю, позволило бы участнику подтвердить существование — закрепив его — приватного разговора другого участника. Идемпотентно в обе стороны: закрепление уже закреплённого разговора и открепление никогда не закреплённого разговора — оба являются no-op. Без `ViewerBlockGuard`.

```http
PUT /ai/chat/conversations/:id/pin
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "pinned": true
}
```

**Ответ** `200 OK`
```json
{
  "id": "conversation-uuid",
  "isPinned": true
}
```

### Поиск по разговорам

```http
GET /ai/chat/conversations/search?q=продукты
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Поиск без учёта регистра по сообщениям пользователей и ассистента во всех разговорах, которые видит вызывающий. `q` обрезается по краям и до 100 символов; короче 2 символов ничего не находит. До 20 разговоров, до 3 совпадений в каждом. В аккаунте tier-2 результат пуст, а `encryptionRestricted` равно `true`. См. `docs/wiki/features/chat-conversation-search.md`.

**Ответ** `200 OK`
```json
{
  "results": [
    {
      "conversationId": "conversation-uuid",
      "title": "Расходы на еду в этом месяце",
      "isShared": false,
      "updatedAt": "2026-05-20T14:30:00Z",
      "hits": [
        { "messageId": "message-uuid", "role": "user", "createdAt": "2026-05-20T14:30:00Z", "snippet": "…потратил на продукты в этом месяце?" }
      ]
    }
  ],
  "encryptionRestricted": false
}
```

### Закреплённые вопросы

Сохранённые вопросы к чату самого пользователя, одинаковые во всех аккаунтах. См. `docs/wiki/features/chat-pinned-questions.md`.

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/ai/chat/pinned-questions` | `[{ "id", "text", "createdAt" }]`, от старых к новым |
| `POST` | `/ai/chat/pinned-questions` | Тело `{ "text": "Сколько я потратил за неделю?" }` (1–500 символов, не пустое). `201`; повторное закрепление того же текста ничего не меняет; не более 8, дальше `400 PIN_LIMIT_REACHED` |
| `DELETE` | `/ai/chat/pinned-questions/:id` | `204`; `404`, если вопрос принадлежит не вызывающему |

### Оценить ответ

```http
PUT /ai/chat/messages/:messageId/feedback
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "rating": "down", "reason": "wrong_numbers", "comment": "Итог занижен", "locale": "ru" }
```

Одна оценка на пользователя и сообщение ассистента; повторная отправка заменяет её. `rating` — `up` или `down`. Необязательны: `reason` (`wrong_numbers`, `misunderstood`, `wrong_action`, `other`) и `comment` (до 280 символов), оба сохраняются только при `down`, а также `locale` (до 10). Квоту AI не расходует. `404`, если это не ответ ассистента в разговоре, который видит вызывающий; `403 CHAT_FEEDBACK_UNAVAILABLE` в аккаунте tier-2. См. `docs/wiki/features/chat-answer-feedback.md`.

**Ответ** `200 OK` — `{ "messageId", "rating", "reason" }`.

`DELETE /ai/chat/messages/:messageId/feedback` удаляет оценку, `204 No Content`.

### Разбор дохода из текста

```http
POST /ai/parse-income
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "text": "сегодня пришла зарплата 5000 zł" }
```

С учётом AI (`parse`, 1.0). Аналог разбора расхода для доходов — сопоставляет с категориями **доходов**. Те же ограничения и ответ, но без `merchant`.

### Извлечь текст из изображения

```http
POST /ai/extract-text
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "imageBase64": "<base64>" }
```

С учётом AI (`ocr`, 2.0). Простой OCR — возвращает `{ "text": "..." }` без разбора чека.

### Сканирование ценника

```http
POST /ai/scan-price-tag
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "imageBase64": "<base64>", "mimeType": "image/jpeg" }
```

С учётом AI (`ocr`, 1.0). Читает один ценник с полки; ничего не создаёт.

**Ответ** `201 Created`
```json
{
  "productName": "Масло 82%",
  "price": 6.99,
  "currencyCode": "PLN",
  "size": "200 g",
  "unitPriceText": "34.95 / kg",
  "regularPrice": 8.49,
  "promoUntil": "2026-09-30",
  "requiresLoyaltyCard": false
}
```

Любое поле, кроме `requiresLoyaltyCard`, может быть `null`.

### Подсказать категорию

```http
GET /ai/suggest-category?description=Uber%20ride
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Сначала ищет в истории аккаунта, затем обращается к модели. **Ответ** `200 OK` — `{ "categoryId", "categoryName", "confidence", "source": "history" | "ai" }`. Ответ из истории бесплатный, обращение к модели стоит половину AI-кредита. Не более 30 запросов в минуту; пустой `description` — `400`.

### Проверка дубликата чека

```http
GET /ai/receipt-duplicate?fingerprint=<sha>
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Первый этап предупреждения о дубликате чека: сканировали ли и сохраняли ли уже этот самый файл? Клиент отправляет только отпечаток, посчитанный на устройстве. `fingerprint` — SHA-256 от base64-текста файла, 64 шестнадцатеричных символа в нижнем регистре. Намеренно **не** учитывается в квоте AI. Второй этап (другой файл с тем же продавцом/суммой/валютой/датой ±1 день) сообщает сам `POST /ai/scan-receipt`. См. `docs/wiki/features/receipt-duplicate-warning.md`.

**Ответ** `200 OK`
```json
{
  "duplicate": {
    "kind": "exact",
    "expenseId": "uuid",
    "clientId": "uuid",
    "merchant": "Lidl",
    "description": null,
    "amount": 84.37,
    "currencyCode": "PLN",
    "date": "2026-09-20T00:00:00.000Z",
    "source": "ocr"
  }
}
```

`duplicate` равен `null`, если совпадений нет. `kind` — `exact` для того же файла и `likely` для совпадения второго этапа; у второго могут быть ещё `amountOnly` и `withoutItems`.

### Категоризация расходов / доходов без категории

```http
POST /ai/categorize-uncategorized
POST /ai/categorize-uncategorized-income
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer, **только чтение**: предлагает категории для строк аккаунта без категории; клиент применяет проверенный результат через эндпоинты категорий и `PATCH /expenses/bulk` / `PATCH /incomes/bulk`. Для расходов сначала применяются правила категорий продавцов, до любого обращения к модели. Вне месячной квоты AI, со своим суточным лимитом на аккаунт (`AI_CATEGORIZE_MAX_PER_DAY`, общий для обоих проходов). См. `docs/wiki/features/categorize-uncategorized.md`.

**Ответ** `201 Created` — `CategorizeSuggestionsResponse` (для доходов — `incomes` вместо `expenses`, `packages/shared-types/src/dto/ai.ts`):
```json
{
  "expenses": [ { "id": "uuid", "clientId": "uuid", "merchant": "Orlen", "description": null, "amount": 250, "currencyCode": "PLN", "date": "2026-09-12" } ],
  "groups": [ { "categoryId": "uuid", "proposedName": null, "expenseIds": ["uuid"] } ],
  "unassigned": [],
  "skippedEncrypted": 0,
  "remainingToday": 4,
  "limitReached": false
}
```

У доходов вместо `merchant` поле `source`; в обоих случаях id лежат в `groups[].expenseIds`. Группа с `categoryId: null` содержит `proposedName` для ещё не существующей категории.

### Цели накоплений

Всё под JWT + контекстом аккаунта. Типы: `packages/shared-types/src/dto/goal.ts`.

```http
POST /ai/goals
Content-Type: application/json

{ "name": "Отпуск", "targetAmount": 5000, "currencyCode": "EUR", "deadline": "2027-06-01" }
```
Закрыто для viewer, с учётом AI (`goal_plan`, 2.0). Создаёт цель и AI-план накоплений. `name` — до 200 символов. **Ответ** `201 Created` — `{ "goal": SavingsGoal, "plan": GoalPlan }`.

```http
GET /ai/goals
GET /ai/goals/:id
GET /ai/goals/:id/progress
```
`progress` возвращает `{ "goal", "percentComplete", "onTrack", "projectedCompletionDate", "monthlyNeeded", "behindByAmount" }`; `projectedCompletionDate` — `YYYY-MM-DD` или `"N/A"`.

```http
PATCH /ai/goals/:id
Content-Type: application/json

{ "currentAmount": 1200 }
```
Закрыто для viewer. Любые из `name`, `targetAmount`, `deadline`, `currentAmount`, `status` (`active`, `paused`, `completed`, `failed`). Рост `currentAmount` записывается ещё и как взнос; достижение `targetAmount` завершает активную цель.

```http
DELETE /ai/goals/:id
GET /ai/goals/:id/contributions
POST /ai/goals/:id/regenerate-plan
```
`DELETE` закрыт для viewer и возвращает `{ "success": true }`. `contributions` возвращает последние 20 взносов, от новых к старым. `regenerate-plan` закрыт для viewer и учитывается в квоте AI (`goal_plan`, 2.0).

---

## Аналитика

Эндпоинты `/analytics/*` требуют заголовок `X-Account-Id`.

### Сводка по расходам

```http
GET /analytics/summary?startDate=2026-09-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `startDate` | ISO 8601 | Начало периода (обязательно) |
| `endDate` | ISO 8601 | Конец периода (обязательно) |

**Ответ** `200 OK`
```json
{
  "period": {
    "start": "2026-09-01T00:00:00.000Z",
    "end": "2026-09-30T00:00:00.000Z"
  },
  "totalIncome": 200000.00,
  "totalExpenses": 125045.50,
  "totalDiscountSavings": 1840.00,
  "netSavings": 74954.50,
  "expensesByCategory": [
    {
      "categoryId": "uuid",
      "categoryName": "Еда и рестораны",
      "amount": 31538.00,
      "percentage": 25.2,
      "count": 15
    }
  ],
  "expensesByCurrency": [
    { "currencyCode": "RUB", "totalExpenses": 125045.50, "transactionCount": 47 }
  ],
  "topExpenses": [
    {
      "id": "uuid",
      "description": "Аренда квартиры",
      "amount": 50000.00,
      "date": "2026-09-01T00:00:00.000Z",
      "categoryName": "Жильё"
    }
  ],
  "trends": {
    "vsLastPeriod": 16.3,
    "vsAverage": 7.5
  }
}
```

В `topExpenses` до 10 строк. `trends` — проценты: к предыдущему периоду и к среднему за три предыдущих календарных месяца. Возвраты уменьшают траты. Запланированные расходы не учитываются. Итоги — в валюте пользователя (`currencyCode`); сумма без известного курса не входит в итог, и тогда `fxApproximate` равен `true`. Разбивку без пересчёта даёт `expensesByCurrency`. В аккаунте tier-2 приходит та же структура с нулями и `"encryptionRestricted": true`.

### Тренды расходов

```http
GET /analytics/trends?startDate=2026-09-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `startDate` | ISO 8601 | Начало периода (обязательно) |
| `endDate` | ISO 8601 | Конец периода (обязательно) |

**Ответ** `200 OK` — простой массив сумм по дням; дня без расходов в нём нет:
```json
[
  { "date": "2026-09-01", "amount": 26264.58 },
  { "date": "2026-09-03", "amount": 1250.00 }
]
```

В аккаунте tier-2 ответ вместо этого — `{ "encryptionRestricted": true, "data": [] }`.

### Разбивка по тегам

```http
GET /analytics/by-tag?startDate=2026-09-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `startDate` | ISO 8601 | Начало периода (обязательно) |
| `endDate` | ISO 8601 | Конец периода (обязательно) |

**Ответ** `200 OK` — простой массив, отсортированный по `amount` по убыванию:
```json
[
  {
    "tagId": "uuid",
    "tagName": "командировка",
    "color": "#3498DB",
    "amount": 75000.00,
    "count": 8,
    "percentage": 35.2
  }
]
```

Для полностью зашифрованного (tier-2) аккаунта ответ вместо этого — `{ "encryptionRestricted": true, "data": [] }`.

### Разбивка по проектам

```http
GET /analytics/by-project
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Без параметров запроса — суммы охватывают всё время жизни каждого проекта. `budget` равен `null`, если у проекта нет бюджета.

**Ответ** `200 OK` — простой массив (или `{ "encryptionRestricted": true, "data": [] }` для tier-2 аккаунта):
```json
[
  {
    "projectId": "uuid",
    "projectName": "Ремонт кухни",
    "color": "#E67E22",
    "totalExpenses": 192000.00,
    "totalIncome": 0,
    "expenseCount": 8,
    "budget": 300000.00,
    "isArchived": false
  }
]
```

### Разбивка по позициям чеков

```http
GET /analytics/items?startDate=2026-09-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Топ-50 позиций чеков за период по сумме трат, сгруппированных по описанию (без пробелов по краям, в нижнем регистре). Учитываются только расходы со сканированного чека (`source: "ocr"`); `count` — суммарное количество. В аккаунте tier-2 ответ — `{ "encryptionRestricted": true, "data": [] }`.

**Ответ** `200 OK`
```json
[
  { "description": "молоко 2%", "totalSpent": 42.60, "count": 12, "avgPrice": 3.55 }
]
```

### Аналитика по всем счетам

```http
GET /all-accounts/analytics?start=2026-09-01&end=2026-09-30&exclude=<id>,<id>
Authorization: Bearer <token>
```

Расходы и доходы по **всем** аккаунтам, в которых состоит пользователь, в `user.currencyCode`. Привязка к пользователю: заголовок `X-Account-Id` не нужен. `start` / `end` - `YYYY-MM-DD`, период - не длиннее 1096 дней (иначе `400`). `exclude` - список id аккаунтов через запятую, которые нужно исключить (фильтр поверх членства, а не белый список). Аккаунты с шифрованием tier-2 перечисляются, но не суммируются. Категории объединяются по отображаемому названию; запланированные расходы, суммы по разделённым счетам и переводы между включёнными аккаунтами не учитываются. Подробнее: `docs/wiki/features/all-accounts-analytics.md`.

**Ответ** `200 OK` - `AllAccountsAnalyticsResponse` (`packages/shared-types/src/dto/all-accounts.ts`): `currencyCode`, `start`, `end`, `groupId`, `fxApproximate`, `computedAt`, `totals`, `accounts[]`, `months[]`, `expenseCategories[]`, `incomeCategories[]`.

### Сводный отчёт (все аккаунты / группа)

```http
POST /all-accounts/reports
Authorization: Bearer <token>
Content-Type: application/json

{ "format": "pdf", "startDate": "2026-09-01", "endDate": "2026-09-30", "exclude": [], "groupId": "<group-uuid>" }
```

Один PDF / Excel / CSV по всем аккаунтам пользователя или по одной группе (`groupId`, тариф **Pro** - иначе `403 TIER_REQUIRED`). `format` - `pdf`, `excel` или `csv`. Необязательные поля: `includeIncomes`, `includeExpenses`, `locale`, `exclude`. В файле есть столбцы «Аккаунт» и «Примечание» и подытог по каждому аккаунту; строки с примечанием выводятся, но в итоги не входят. Отчёт сохраняется с `accountId = null`, принадлежит пользователю и удаляется через 7 дней; скачивание - `GET /reports/:id/download`. `400`, если не осталось аккаунтов для включения.

**Ответ** `201 Created`: `{ "reportId", "status": "completed", "downloadUrl", "fileName", "fileSize" }`.

### Группы аккаунтов (Pro)

Все маршруты требуют тариф **pro** и привязаны к пользователю (без `X-Account-Id`). Не более 20 групп на пользователя (`400 GROUP_LIMIT`). Чужая группа - `404`.

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/account-groups` | Список групп пользователя: `[{ id, name, accountIds }]` |
| `POST` | `/account-groups` | Создать. Тело `{ "name": "Аренда", "accountIds": ["<uuid>"] }` (имя 1-100 символов, 1-100 id, пользователь должен состоять в каждом аккаунте) |
| `PATCH` | `/account-groups/:id` | Заменить имя и аккаунты (то же тело) |
| `DELETE` | `/account-groups/:id` | `204`. Удалить только группу; аккаунты и данные не затрагиваются |
| `GET` | `/account-groups/:id/analytics?start=&end=` | Аналитика по всем счетам, ограниченная аккаунтами группы (с повторной фильтрацией по текущему членству) |

### Детализация экономии (скидки / залоги)

```http
GET /analytics/savings-detail?kind=discount&startDate=2026-01-01&endDate=2026-09-30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Источник для нажимаемых строк «Экономия на скидках» / «Оплаченные залоги» во вкладке аналитики — те же колонки `Expense.discountAmount` / `Expense.depositAmount`, что читают чат-инструменты `get_discount_total` / `get_deposit_total`. `kind` обязателен (`discount` или `deposit`, иначе `400`); `startDate` по умолчанию — за всё время, `endDate` — сегодня. Суммы переводятся в `user.currencyCode`; строка без курса исключается из `total` и помечается. Подробности: `docs/wiki/features/deposit-and-discount-totals.md`.

**Ответ** `200 OK` — `SavingsSummaryResponse` (`packages/shared-types/src/dto/analytics.ts`):
```json
{
  "kind": "discount",
  "encryptionRestricted": false,
  "total": 184.20,
  "receiptCount": 37,
  "byMerchant": [ { "merchant": "Biedronka", "amount": 96.10, "receiptCount": 21 } ],
  "recent": [ { "date": "2026-09-26", "merchant": "Lidl", "amount": 4.50, "expenseId": "uuid" } ],
  "totalsByCurrency": { "PLN": 184.20 },
  "baseCurrency": "PLN",
  "fxConverted": false,
  "fxApproximate": false,
  "unconvertedCount": 0,
  "truncated": false,
  "period": { "startDate": "2026-01-01", "endDate": "2026-09-30" }
}
```

### Нарисовать график из чата

```http
POST /charts/adhoc/image
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "measure": "expense",
  "subject": "Продукты",
  "subjectKind": "category",
  "groupBy": "month",
  "form": "bar",
  "period": "this_year"
}
```

Рисует картинкой график, который ассистент предложил через `draw_chart`. В теле только описание графика; цифры сервер считает сам. Маршрут только читает, поэтому доступен и viewer. См. `docs/wiki/features/adhoc-charts.md`.

**Параметры тела запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `measure` | string | `expense` или `income` |
| `subject` | string | Название проекта, категории, тега, продавца или товара (опционально, до 80 символов); без него берётся всё |
| `subjectKind` | string | `auto`, `project`, `category`, `tag`, `merchant`, `text` |
| `groupBy` | string | `category`, `subcategory`, `merchant`, `day`, `week`, `month` |
| `form` | string | `pie`, `bar`, `line` |
| `period` | string | `this_week`, `this_month`, `last_month`, `last_3_months`, `this_year`, `all_time`, `custom` |
| `startDate`, `endDate` | string | `YYYY-MM-DD`, для `custom` |

**Ответ** `200 OK` — `image/png`, `Cache-Control: no-store`.

**Ошибки:**
- `403 TIER_REQUIRED` — на бесплатном тарифе доступны только расходы всего аккаунта или одной категории, по категориям или подкатегориям, за эту неделю или этот месяц
- `422` — `{ "refusal": "needs_clarification", "names": [...] }`, если название подходит нескольким объектам, или `{ "refusal" }` со значением `no_data`, `encrypted_full`, `encrypted_names`, `invalid_period` или `rate_limited` (10 новых картинок за 10 минут на пользователя)

### Графики по расписанию

Графики, которые Telegram-бот присылает по расписанию. Только JWT, без `X-Account-Id`: расписания принадлежат пользователю. Создаются только в боте командой `/chartdigest <график> <weekly|monthly>`, маршрута для создания нет. Не более 5 на пользователя, по одному на тип графика. См. `docs/wiki/features/scheduled-chart-digest.md`.

```http
GET /users/me/chart-digests
DELETE /users/me/chart-digests/:id
Authorization: Bearer <token>
```

**Ответ** `200 OK` (`GET`)
```json
[
  {
    "id": "uuid",
    "channel": "telegram",
    "chartType": "by_category",
    "period": "last_month",
    "cadence": "monthly",
    "day": 1,
    "hour": 8,
    "lastSentAt": "2026-09-01T06:10:00.000Z"
  }
]
```

Еженедельный график приходит в понедельник за только что закончившуюся неделю, ежемесячный — 1-го числа за `last_month`; оба в 08:00 по часовому поясу пользователя, при сбое отправка повторяется до 3 часов. После выхода пользователя из аккаунта ничего не отправляется. `lastSentAt` равен `null` до первой успешной отправки. `DELETE` возвращает `{ "success": true }` или `404`, если расписание принадлежит не вызывающему.

---

## Импорт

Массовое создание транзакций из выписки Wise в формате CSV. Оба эндпоинта требуют заголовок `X-Account-Id`.

### Предпросмотр загрузки CSV Wise

```http
POST /import/wise/preview
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: multipart/form-data

file=<wise-statement.csv>
```

Максимальный размер файла: 5 МБ. Парсится через `papaparse`, удаляется BOM, каждая строка классифицируется как `expense` / `income` / `fx`, строки конвертации валют объединяются в пары по совпадению `Payment Reference + Date + противоположный знак`, комиссия `Total fees` сворачивается в абсолютную сумму, и выполняется дедупликация путём проверки `externalRef = 'wise:<TransferWise ID>'` по существующим строкам `Expense`/`Income`/`CurrencyExchange` в аккаунте. Без файла — `400`.

**Ответ** `201 Created`
```json
{
  "status": "parsed",
  "detectedBankId": "wise",
  "totalRows": 124,
  "importable": 118,
  "skipped": 6,
  "rows": [
    {
      "idx": 0,
      "kind": "expense",
      "date": "2024-10-19",
      "amount": 22.19,
      "currencyCode": "EUR",
      "description": "Reserved.com Gdansk",
      "merchant": "Reserved.com Gdansk",
      "externalRef": "wise:5478821093",
      "alreadyImported": false
    },
    {
      "idx": 7,
      "kind": "fx",
      "date": "2024-10-15",
      "amount": 120.00,
      "currencyCode": "USD",
      "description": "Currency exchange",
      "externalRef": "wise:5478811010+5478811011",
      "alreadyImported": false,
      "fxFromCurrency": "USD",
      "fxFromAmount": 120.00,
      "fxToCurrency": "EUR",
      "fxToAmount": 109.50,
      "fxRate": 0.9125
    }
  ]
}
```

`suggestedCategoryName` есть только у строк, для которых предложена категория. У строк могут быть и необязательные поля из раздела **Предпросмотр загрузки банковской выписки**.

### Подтверждение выбранных строк

```http
POST /import/wise/commit
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "rows": [ /* WiseImportRow[] — только строки, которые оставил пользователь */ ]
}
```

Закрыто для viewer. Маршрут оставлен для установленных версий приложения ниже 1.59.0; более новые подтверждают выписку Wise через `POST /import/bank/commit` с `bankId: "wise"`. Все вставки оборачиваются в одну `prisma.$transaction`. Строки с `alreadyImported: true` отбрасываются на сервере. Каждая созданная запись получает `source: 'import'` (на `Expense`) и `externalRef`. Создаётся `ImportBatch`, чтобы импорт можно было откатить.

**Ответ** `201 Created`
```json
{
  "createdExpenses": 96,
  "createdIncomes": 19,
  "createdExchanges": 3,
  "batchId": "batch-uuid"
}
```

---

## Импорт из банка

Массовое создание транзакций из банковской выписки (CSV, XLSX, OFX или PDF). Все эндпоинты требуют `X-Account-Id` и защищены `JwtAuthGuard + AccountContextGuard`.

Поддерживаемые значения `bankId`:

| Группа | Id |
|---|---|
| Польша | `mbank`, `pko`, `ing`, `millennium`, `pekao`, `erste` (PDF), `alior` (PDF) |
| Германия | `sparkasse`, `volksbank`, `dkb`, `ing-de`, `comdirect`, `commerzbank`, `n26` |
| Украина | `privatbank` (XLSX/CSV), `monobank` |
| Бразилия | `nubank` |
| Международные | `revolut`; `wise` — только при подтверждении (для предпросмотра есть отдельный маршрут, см. **Импорт**) |
| Другие приложения для бюджета | `monefy`, `wallet`, `moneymanager` |
| Без привязки к банку | `ofx` (любой файл OFX), `universal` (маппинг колонок), `ai` (PDF любого банка, читает модель) |

Кодировка CSV (UTF-8, Windows-1250, Windows-1251) определяется автоматически. PDF-выписки (определяются по заголовку `%PDF`) пропускают обработку заголовков/маппинга/отпечатка CSV, и их текст извлекается перед парсингом. Подробности: `docs/wiki/features/bank-statement-import.md`.

### Предпросмотр загрузки банковской выписки

```http
POST /import/bank/preview?bankId=mbank&mappingId=<uuid>&encoding=auto
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: multipart/form-data

file=<statement.csv | .xlsx | .ofx | .pdf>
```

Максимальный размер файла: 5 МБ, не более 20 запросов/мин. Переданный в запросе `mapping` важнее всего остального; без него парсер выбирается в следующем порядке: `mappingId` → `bankId` → сохранённый отпечаток заголовка → автоопределение → AI (только с согласия аккаунта). Если указанный парсер не прочитал ни одной строки, включается определение. FX-строки (одна дата, противоположный знак, разная валюта) объединяются в одну строку `fx` (`externalRef` `bank:<bankId>:fx:<date>:<from>:<to>`). Каждая строка получает детерминированный `externalRef` (`bank:<bankId>:<isoDate>:<signedAmountCents>:<sha256(normalizedDesc).slice(0,8)>`); одинаковая строка, повторённая в том же файле, получает суффикс `#2`, `#3`. Выполняются два слоя дедупликации: (1) точное совпадение `externalRef` (повторный импорт того же файла); (2) совпадение по содержимому `(date, signedAmountCents, currency)` со всеми Expense/Income аккаунта независимо от источника. Совпавшие строки возвращаются с `alreadyImported: true` (автоматически снимаются в интерфейсе).

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `bankId` | string | Принудительно использовать конкретный парсер банка (опционально) |
| `mappingId` | string | Применить сохранённый маппинг колонок (опционально) |
| `encoding` | string | `auto`, `utf-8` или `windows-1250` (опционально) |

**Поля тела (multipart)**
| Поле | Тип | Описание |
|------|-----|----------|
| `file` | file | Файл выписки (CSV, XLSX, OFX или PDF) |
| `password` | string | Пароль защищённого PDF, до 128 символов (опционально) |
| `mapping` | string | Встроенный JSON `ColumnMapping` для универсального парсера (опционально) |
| `delimiter` | string | Переопределение разделителя CSV (опционально) |
| `amountFormat` | string | `polish` или `standard` (опционально) |
| `dateFormat` | string | `auto`, `DD.MM.YYYY`, `DD-MM-YYYY` или `YYYY-MM-DD` (опционально) |

**Ответ** `201 Created`
```json
{
  "status": "parsed",
  "detectedBankId": "mbank",
  "totalRows": 124,
  "importable": 118,
  "skipped": 6,
  "parseErrors": 0,
  "headerFingerprint": "<sha-256 hex>",
  "rows": [
    {
      "idx": 0,
      "kind": "expense",
      "date": "2024-10-19",
      "amount": 22.19,
      "currencyCode": "PLN",
      "description": "Biedronka Gdansk",
      "merchant": "Biedronka",
      "externalRef": "bank:mbank:2024-10-19:-2219:9f8a2b1c",
      "suggestedCategoryName": "Продукты",
      "alreadyImported": false
    }
  ]
}
```

Значения `status`:
- `parsed` — `rows` можно проверять
- `needs_mapping` — колонки нужно сопоставить вручную; приходят `headers` и `sampleRows`
- `needs_picker` — банк не распознан; приходит `supportedBanks`
- `needs_ai_consent` — файл может прочитать AI, если аккаунт согласится (см. **Дать согласие на AI-импорт**)

В зависимости от файла в ответе бывают ещё `accounts`, `transferSuggestions`, `balanceCheck`, `currencyAssumed`, `extractionWarning`, `droppedPages`, `aiInferred`, `aiMapping`, `aiBankLabel`, `delimiter`, `amountFormat` и `dateFormat`. Необязательные поля строк: `matchedExpenseId`, `possibleMerge`, `mergeCandidateIds`, `skipReason` (`card_bill_payment`, `savings_movement`), `paymentMethod`, `paymentCard`, `suggestedAccountId`, `categorySuggestions`, `duplicateAccountIds`. Типы: `packages/shared-types/src/dto/import.ts`.

**Ошибки** `400`: `PARSE_FAILED`, `ENCODING_UNKNOWN`, `PDF_PASSWORD_REQUIRED`, `PDF_PASSWORD_INCORRECT`.

### Подтверждение выбранных строк

```http
POST /import/bank/commit
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "rows": [ /* ImportRow[] — только строки, которые оставил пользователь */ ],
  "bankId": "mbank",
  "headerFingerprint": "<sha-256 hex>",
  "mapping": { "date": "Data", "amount": "Kwota", "description": "Opis" },
  "saveMapping": { "name": "Моя выписка mBank" }
}
```

Закрыто для viewer. Все вставки записываются в одну `prisma.$transaction` с `source: 'import'` и детерминированным `externalRef`. Строки с `alreadyImported: true` отбрасываются на сервере; строки, чей `externalRef` уже есть в аккаунте или повторяется в запросе, пропускаются и считаются в `skippedDuplicates`. В той же транзакции создаётся `ImportBatch`, чтобы импорт можно было откатить позже (см. **Партии импорта**). Опциональное поле `saveMapping` сохраняет маппинг колонок (по ключу `headerFingerprint`) для автоматического применения при будущих импортах; оно работает только вместе с `mapping` и `headerFingerprint`.

**Ответ** `201 Created`
```json
{
  "createdExpenses": 96,
  "createdIncomes": 19,
  "createdExchanges": 3,
  "createdTransfers": 0,
  "skippedTransferPairs": 0,
  "checkedExpenses": 0,
  "skippedDuplicates": 6,
  "parseErrors": 0,
  "savedMappingId": "mapping-uuid",
  "batchId": "batch-uuid"
}
```

Другие необязательные поля тела: `importGroupId` (связывает партии одной выписки, разделённой между аккаунтами), `transferPairs` (`[{ "rowIdx", "counterpartId" }]` — строки, которые оказались переводами между своими аккаунтами), `markCleared` и `confirmedExpenseIds` (отметить уже записанные расходы как сверенные с выпиской), а также `delimiter`, `encoding`, `amountFormat`, `dateFormat` для сохраняемого маппинга. У строки может быть `categoryId`. Если ничего не вставлено, `batchId` отсутствует.

### Список сохранённых маппингов

```http
GET /import/bank/mappings
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Возвращает сохранённые маппинги колонок аккаунта (один на `headerFingerprint`).

### Создать сохранённый маппинг

```http
POST /import/bank/mappings
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "name": "Моя банковская выписка",
  "headerFingerprint": "<sha-256 hex>",
  "bankId": "universal",
  "mapping": { "date": "Data", "amount": "Kwota", "description": "Opis" },
  "delimiter": ";",
  "encoding": "windows-1250",
  "amountFormat": "polish",
  "dateFormat": "DD.MM.YYYY"
}
```

Закрыто для viewer. Значения по умолчанию: `bankId` — `universal`, `delimiter` — `;`, `encoding` — `utf-8`, `amountFormat` — `polish`, `dateFormat` — `auto`.

**Ответ** `201 Created` — сохранённый маппинг.

### Удалить сохранённый маппинг

```http
DELETE /import/bank/mappings/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer. **Ответ** `204 No Content`; `404`, если такого маппинга в аккаунте нет.

### Запросить новый банк

Пересылает запрос на поддержку банка (название, опциональные заметки, опциональная пример-выписка) в **операционный чат Telegram** — никогда не запрашивающему пользователю.

```http
POST /import/bank/request-bank
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: multipart/form-data

file=<example-statement.csv | example-statement.pdf>   (опционально)
bankName=Example Bank
notes=CSV-экспорт из мобильного приложения
```

Максимальный размер файла: 5 МБ. Не более 5 запросов за 10 минут.

**Ответ** `201 Created`
```json
{ "ok": true }
```

`ok` равен `false`, если сообщение доставить не удалось.

### Дать согласие на AI-импорт

```http
POST /import/bank/ai-consent
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer, ограничение 20 запросов/мин. Записывает однократное согласие аккаунта на отправку фрагментов выписки AI-провайдеру, когда ни один банковский парсер не распознал файл. Предпросмотр согласие не выдаёт: поток такой — предпросмотр → `needs_ai_consent` → пользователь соглашается → этот вызов → снова предпросмотр. Возвращает `{ "ok": true }` (`201`); `400 E2EE_UNSUPPORTED` в аккаунте tier-2. См. `docs/wiki/features/ai-statement-import.md`.

---

## Партии импорта

Отслеживает подтверждённые импорты (Wise + банк), чтобы их можно было откатить. Все эндпоинты требуют `X-Account-Id` и защищены `JwtAuthGuard + AccountContextGuard`.

### Список партий импорта

Возвращает последние 20 партий импорта аккаунта. `canRollback` равно `true`, когда партия всё ещё в статусе `committed` и находится в пределах 30-дневного окна отката.

```http
GET /import/batches
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "batches": [
    {
      "id": "batch-uuid",
      "source": "bank:mbank",
      "importedAt": "2026-05-20T14:00:00Z",
      "rowCount": 118,
      "status": "committed",
      "canRollback": true
    }
  ]
}
```

`source` — `wise` или `bank:<bankId>`; `status` — `committed` или `rolled_back`. Тот, кто импортировал выписку, разделённую между аккаунтами, видит ещё `linkedAccountNames` — другие аккаунты, куда она попала.

### Получить отчёт по импорту

```http
GET /import/batches/:id/report
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Что импортированная выписка говорит о деньгах пользователя, в его валюте. `404`, если партии нет в этом аккаунте. Если импортировано меньше 10 расходов или аккаунт tier-2, `hasEnoughData` равно `false`, а списки пусты.

**Ответ** `200 OK` — `ImportReportResponse` (`packages/shared-types/src/dto/import.ts`):
```json
{
  "batchId": "batch-uuid",
  "baseCurrency": "PLN",
  "fxApproximate": false,
  "hasEnoughData": true,
  "periodStart": "2026-07-01",
  "periodEnd": "2026-09-30",
  "monthsCovered": 3,
  "expenseCount": 118,
  "totalSpent": 9420.50,
  "totalIncome": 21000.00,
  "monthlyAverageSpend": 3140.17,
  "categories": [ { "categoryId": "uuid", "name": "Продукты", "color": "#2ECC71", "amount": 2810.40, "percentage": 29.8 } ],
  "topMerchants": [ { "name": "Biedronka", "visits": 31, "amount": 1645.20 } ],
  "subscriptions": [ { "name": "Netflix", "amount": 43.00, "currencyCode": "PLN", "billingCycle": "monthly", "charges": 3, "lastDate": "2026-09-14", "nextRenewalDate": "2026-10-14", "categoryId": "uuid" } ],
  "duplicates": [ { "payee": "Orlen", "amount": 250.00, "currencyCode": "PLN", "date": "2026-08-03", "expenseIds": ["uuid", "uuid"] } ],
  "budgetSuggestions": [ { "categoryId": "uuid", "name": "Продукты", "monthlyAmount": 950 } ]
}
```

Не более 6 категорий и по 5 записей в `topMerchants`, `duplicates` и `budgetSuggestions`.

### Откатить партию импорта

Закрыто для viewer. Мягко удаляет (`isDeleted: true`) каждую транзакцию, созданную партией, и очищает их `externalRef`, чтобы тот же файл можно было повторно импортировать без проблем, затем помечает партию как `rolled_back`. Переводы между своими аккаунтами, созданные импортом, удаляются, а заменённые ими записи возвращаются. Если выписка была разделена между аккаунтами, откатываются и остальные её партии, созданные вызывающим; `rolledBack` — общее число.

```http
DELETE /import/batches/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{ "rolledBack": 118 }
```

**Ошибки:**
- `404 Not Found` — Партия не найдена в этом аккаунте
- `403 Forbidden` — Уже откачена или истекло 30-дневное окно отката

---

## WhatsApp

WhatsApp-бот работает на Meta Business Cloud API. Эндпоинты webhook **исключены из префикса `/api/v1`** — их полный путь `/whatsapp/webhook` (без префикса версии). Они не защищены JWT; вместо этого входящие события проверяются HMAC-подписью.

### Верификация webhook (рукопожатие)

Meta отправляет GET-рукопожатие при регистрации webhook. Эндпоинт отвечает значением `hub.challenge` только когда `hub.mode=subscribe` и `hub.verify_token` совпадает с настроенным `WHATSAPP_VERIFY_TOKEN`.

```http
GET /whatsapp/webhook?hub.mode=subscribe&hub.verify_token=<token>&hub.challenge=<challenge>
```

**Ответ** `200 OK` — текстовое значение `hub.challenge` (или `403 Forbidden` при несовпадении).

### Входящее событие webhook

Принимает события сообщений WhatsApp. Тело запроса проверяется подписью HMAC-SHA256 (заголовок `X-Hub-Signature-256`), вычисленной по сырому телу запроса с использованием `WHATSAPP_APP_SECRET`. При корректной подписи эндпоинт немедленно отвечает `200` и обрабатывает обновление асинхронно (Meta повторяет запрос при любом ответе, отличном от 200).

```http
POST /whatsapp/webhook
X-Hub-Signature-256: sha256=<hmac>
Content-Type: application/json

{ /* полезная нагрузка webhook WhatsApp от Meta */ }
```

**Ответ** `200 OK` (пустой) при успехе, `401 Unauthorized` при недействительной/отсутствующей подписи.

### Сгенерировать код привязки WhatsApp

Защищён JWT (также требует `X-Account-Id`). Генерирует код привязки из 8 символов (заглавные латинские буквы и цифры, без похожих друг на друга 0, O, 1, I, L), который пользователь отправляет боту через `wa.me` deep-link, чтобы подключить свой номер WhatsApp. Код действует 10 минут, новый отменяет предыдущий. Из одного чата можно попробовать 5 кодов за 15 минут. Коды Telegram и Slack устроены так же.

```http
POST /users/me/whatsapp-link-code
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `201 Created`
```json
{
  "code": "K7MP2XQ9",
  "expiresAt": "2026-05-20T14:10:00Z",
  "waPhoneNumber": "+15551234567"
}
```

### Получить статус привязки WhatsApp

```http
GET /users/me/whatsapp-link
Authorization: Bearer <token>
```

**Ответ** `200 OK`
```json
{
  "linked": true,
  "waPhoneNumber": "+15559876543",
  "waProfileName": "John Doe",
  "linkedAt": "2026-05-19T10:00:00Z"
}
```

Возвращает `{ "linked": false }`, когда номер WhatsApp не привязан.

### Отвязать WhatsApp

```http
DELETE /users/me/whatsapp-link
Authorization: Bearer <token>
```

**Ответ** `200 OK`
```json
{ "success": true }
```

## Боты Telegram и Slack

Оба бота устроены как WhatsApp выше: неаутентифицированный вебхук, проверяемый секретом, и защищённые JWT эндпоинты привязки в `/users/me`. Подробности о ботах: `docs/wiki/telegram-bot.md`, `docs/wiki/slack-bot.md`.

### Вебхук Telegram

```http
POST /telegram/webhook
X-Telegram-Bot-Api-Secret-Token: <secret>
```

Без префикса `/api/v1`. `403`, если заголовок-секрет не совпадает; иначе апдейт обрабатывается и возвращается `200`.

### Привязка Telegram

```http
POST /users/me/telegram-link-code      (JWT + X-Account-Id)
GET /users/me/telegram-link            (JWT)
DELETE /users/me/telegram-link         (JWT)
```

`POST` возвращает `{ "code", "expiresAt", "botUsername" }` — пользователь отправляет боту `/link <code>`; привязка связывается с аккаунтом из `X-Account-Id`. `GET` возвращает `{ "linked": true, "telegramUsername", "linkedAt" }` или `{ "linked": false }`. `DELETE` возвращает `{ "success": true }`.

### События и интерактивность Slack

```http
POST /slack/events
POST /slack/interactivity
X-Slack-Signature: v0=<hmac>
X-Slack-Request-Timestamp: <unix>
```

Без префикса `/api/v1`. Проверяются по схеме HMAC `v0=` над сырым телом с `SLACK_SIGNING_SECRET` (`401` при неудаче); `url_verification` возвращает challenge. `interactivity` приходит в form-encoded виде (нажатия кнопок).

### Установка Slack (OAuth для нескольких workspace)

```http
GET /slack/install
GET /slack/oauth/callback?code=...&state=...
```

Без префикса `/api/v1`, публичные. `install` сохраняет одноразовый state в Redis (10 мин) и перенаправляет на страницу авторизации Slack (страница `503`, если OAuth не настроен); `callback` проверяет state, обменивает code и сохраняет зашифрованную установку, отдавая HTML-страницу с результатом.

### Привязка Slack

```http
POST /users/me/slack-link-code         (JWT + X-Account-Id)
GET /users/me/slack-link               (JWT)
DELETE /users/me/slack-link            (JWT)
```

`POST` возвращает `{ "code", "expiresAt" }`; `GET` — `{ "linked": true, "slackProfileName", "linkedAt" }` или `{ "linked": false }`.

---

## Синхронизация

Все эндпоинты синхронизации требуют заголовок `X-Account-Id`.

### Отправка изменений

```http
POST /sync/push
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "changes": [
    {
      "entityType": "expense",
      "entityId": "client-uuid",
      "operation": "create",
      "accountId": "account-uuid",
      "clientVersion": 1,
      "payload": {
        "categoryId": "uuid",
        "amount": 150.00,
        "currencyCode": "RUB",
        "description": "Кофе",
        "date": "2026-09-15T10:00:00Z"
      }
    },
    {
      "entityType": "expense",
      "entityId": "client-uuid-2",
      "operation": "update",
      "accountId": "account-uuid",
      "clientVersion": 2,
      "payload": { "amount": 200.00 }
    },
    {
      "entityType": "expense",
      "entityId": "client-uuid-3",
      "operation": "delete",
      "accountId": "account-uuid",
      "clientVersion": 3,
      "payload": {}
    }
  ]
}
```

Закрыто для viewer. `entityId` — id, который записи дало устройство; у зашифрованной записи есть ещё `encryptedPayload` и `encryptionKeyVersion`. Состав `payload` для каждого типа описан в `packages/shared-types/src/dto/sync.ts`.

Допустимые значения `entityType`: `expense`, `expense_item`, `income`, `tag`, `child`, `expense_child`, `project`, `portfolio_holding`, `investment_transaction`, `shopping_list`, `shopping_list_item`, `tripExpenseShare` и связи `expense_tag`, `income_tag`, `project_expense`, `project_income`, `expense_category_split`. Изменения `budget` и `category` всегда возвращаются с `error`: они записываются через `/budgets` и `/categories`.

**Ответ** `201 Created`
```json
{
  "results": [
    { "entityId": "client-uuid", "status": "success", "serverId": "server-uuid", "serverVersion": 1 },
    { "entityId": "client-uuid-2", "status": "conflict", "serverVersion": 4, "serverData": { } },
    { "entityId": "client-uuid-3", "status": "error", "error": "Entity not found" }
  ],
  "serverTimestamp": "2026-09-15T10:30:00.000Z",
  "summary": { "success": 1, "conflicts": 1, "errors": 1 }
}
```

Результаты идут в порядке изменений, и ошибка в одном не останавливает остальные. Для `expense`, `expense_item` и `income` несовпадение `clientVersion` с сохранённой версией — это `conflict`: ничего не записывается, а в `serverData` приходит запись сервера. См. `docs/wiki/features/offline-first-sync.md`.

### Получение изменений

```http
GET /sync/pull?since=2026-09-15T10:00:00Z
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `since` | ISO 8601 | Время последней синхронизации (опционально; без него приходит всё) |

**Ответ** `200 OK`
```json
{
  "changes": [
    {
      "entityType": "expense",
      "entityId": "server-uuid",
      "operation": "update",
      "data": { },
      "version": 2,
      "timestamp": "2026-09-15T10:30:00.000Z"
    },
    {
      "entityType": "expense",
      "entityId": "server-uuid-2",
      "operation": "delete",
      "data": { },
      "version": 3,
      "timestamp": "2026-09-15T10:31:00.000Z"
    }
  ],
  "serverTimestamp": "2026-09-15T10:35:00.000Z"
}
```

`operation` — `update` для новых и изменённых записей и `delete` для удалённых. Возвращаются типы: `expense`, `expense_item`, `budget`, `category`, `income`, `tag`, `project`, `expense_tag`, `project_expense`, `expense_category_split`, `portfolio_holding`, `investment_transaction`, `shopping_list`, `shopping_list_item`, `child`, `expense_child`. Изображение чека не передаётся никогда.

---

## Геймификация

Все эндпоинты геймификации требуют заголовок `X-Account-Id`. Подробности: `docs/wiki/features/gamification.md`.

### Получить профиль геймификации

```http
GET /gamification/profile
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "totalXp": 85,
  "level": 1,
  "levelProgress": 85,
  "currentStreak": 3,
  "longestStreak": 5,
  "lastActivityDate": "2026-02-10T00:00:00.000Z",
  "achievements": [
    {
      "achievementId": "first_expense",
      "progress": 100,
      "isCompleted": true,
      "unlockedAt": "2026-02-10T12:00:00Z"
    }
  ],
  "recentBadges": [
    {
      "achievementId": "first_expense",
      "unlockedAt": "2026-02-10T12:00:00Z"
    }
  ]
}
```

В `recentBadges` до 5 последних открытых достижений.

### Проверить достижения

Проверяет все правила достижений, обновляет серию и возвращает новые разблокированные значки.

```http
POST /gamification/check
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `201 Created`
```json
{
  "newlyUnlocked": [
    { "achievementId": "first_expense", "unlockedAt": "2026-02-10T12:00:00.000Z" }
  ],
  "updatedProgress": [
    { "achievementId": "expenses_10", "progress": 30 }
  ],
  "streakUpdated": true,
  "currentStreak": 3
}
```

**Примечание:** Проверка достижений также запускается автоматически (fire-and-forget) при создании расходов, доходов или бюджетов.

### Получить определения достижений

Возвращает все доступные определения достижений. `threshold` отсутствует там, где не применяется; `titleKey` и `descriptionKey` — ключи переводов приложения.

```http
GET /gamification/definitions
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
[
  {
    "id": "first_expense",
    "category": "milestone",
    "icon": "🌟",
    "rarity": "common",
    "threshold": 1,
    "xpReward": 10,
    "titleKey": "gamification.achievements.firstExpense.title",
    "descriptionKey": "gamification.achievements.firstExpense.description"
  }
]
```

**Категории достижений:** `budget`, `tracking`, `streak`, `milestone`, `savings`, `social`

**Уровни редкости:** `common` (обычный), `rare` (редкий), `epic` (эпический), `legendary` (легендарный)

**Система XP:** 100 XP за уровень. XP за достижения — от 10 (обычное) до 500 (легендарное).

---

## Инвестиции

Отслеживание инвестиционного портфеля с ценами из Twelve Data API и Yahoo Finance в качестве запасного источника. Все эндпоинты требуют JWT + заголовок `X-Account-Id`. Приложение показывает этот раздел только в аккаунте типа **investment** (`type: 'investment'`); сам API тип аккаунта не проверяет. Вся запись закрыта для viewer; `POST /investments/analytics` открыт, так как только читает данные.

Позиции и транзакции возвращаются как строки базы данных, поэтому десятичные поля (`quantity`, `averageCostBasis`, `totalInvested`, `pricePerUnit`, `totalAmount`, `fee`, `currentPrice`) приходят **строками**; сводка и аналитика возвращают числа. Любой id (`:id`, `holdingId`) может быть серверным id или `localId` клиента, который сервер хранит и возвращает как `clientId`.

### Поиск активов

```http
GET /investments/assets/search?q=AAPL
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|-----------|------|-------------|
| `q` | string | Поисковый запрос (символ или название компании) |

**Ответ** `200 OK`
```json
[
  {
    "symbol": "AAPL",
    "name": "Apple Inc",
    "type": "stock",
    "exchange": "NASDAQ",
    "currency": "USD",
    "isRecommended": true
  },
  {
    "symbol": "AAPL.MX",
    "name": "Apple Inc",
    "type": "stock",
    "exchange": "BMV",
    "currency": "MXN",
    "isRecommended": false
  }
]
```

До 20 результатов, лучшее совпадение первым; `isRecommended: true` только у первого. Массив пуст при пустом запросе, если не задан `TWELVE_DATA_API_KEY` или если поставщик данных недоступен.

### Список позиций

```http
GET /investments/holdings
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "clientId": "client-uuid",
    "accountId": "account-uuid",
    "userId": "user-uuid",
    "assetId": "asset-uuid",
    "asset": {
      "id": "asset-uuid",
      "symbol": "AAPL",
      "name": "Apple Inc",
      "type": "stock",
      "exchange": "NASDAQ",
      "currentPrice": "178.5",
      "priceCurrency": "USD",
      "logoUrl": null,
      "lastPriceUpdate": "2026-02-14T16:00:00.000Z"
    },
    "quantity": "10",
    "averageCostBasis": "165.25",
    "totalInvested": "1652.5",
    "notes": "Долгосрочная позиция",
    "isDeleted": false,
    "syncVersion": 1,
    "createdAt": "2026-01-15T10:00:00.000Z",
    "updatedAt": "2026-01-15T10:00:00.000Z"
  }
]
```

Сначала новые. В строках есть также `encryptedPayload` и `encryptionKeyVersion`.

### Создать позицию

```http
POST /investments/holdings
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "assetSymbol": "AAPL",
  "assetName": "Apple Inc",
  "assetType": "stock",
  "assetExchange": "NASDAQ",
  "assetCurrency": "USD",
  "notes": "Долгосрочная позиция"
}
```

`localId` должен быть UUID; `assetExchange`, `assetCurrency` (по умолчанию `USD`) и `notes` необязательны.

**Значения assetType**: `stock` (акции), `crypto` (криптовалюта), `etf` (фонд), `bond` (облигации), `commodity` (товар)

**Ответ** `201 Created` — позиция в том же виде, что в списке, с нулевыми `quantity`, `averageCostBasis` и `totalInvested`.

**Ошибки:**
- `400 Bad Request` — в аккаунте уже есть позиция по этому активу (удалённая позиция вместо этого восстанавливается)

### Удалить позицию

```http
DELETE /investments/holdings/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `{ "success": true }`; `404`, если позиции нет в этом аккаунте.

**Примечание:** При удалении позиции также удаляются все связанные транзакции. Удаление мягкое.

### Список транзакций

```http
GET /investments/transactions?holdingId=uuid
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `holdingId` | UUID | Фильтр по позиции (опционально) |

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "accountId": "account-uuid",
    "userId": "user-uuid",
    "clientId": "client-uuid",
    "holdingId": "holding-uuid",
    "type": "buy",
    "quantity": "10",
    "pricePerUnit": "165.25",
    "totalAmount": "1652.5",
    "fee": "0",
    "date": "2026-01-15T00:00:00.000Z",
    "notes": "Первая покупка",
    "syncVersion": 1,
    "createdAt": "2026-01-15T10:00:00.000Z"
  }
]
```

Сначала последние по дате. `totalAmount` учитывает комиссию: у покупки она прибавляется, у продажи вычитается.

### Создать транзакцию

```http
POST /investments/transactions
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "localId": "client-generated-uuid",
  "holdingId": "holding-uuid",
  "type": "buy",
  "quantity": 10,
  "pricePerUnit": 165.25,
  "fee": 0,
  "date": "2026-01-15",
  "notes": "Первая покупка"
}
```

**Значения type**: `buy` (покупка), `sell` (продажа)

`localId` должен быть UUID; `quantity` и `pricePerUnit` — больше нуля; `fee` (по умолчанию `0`) и `notes` необязательны. Повтор с тем же `localId` возвращает уже существующую транзакцию.

**Ответ** `201 Created` — строка транзакции.

**Ошибки:**
- `400 Bad Request` — продажа больше, чем есть в позиции
- `404 Not Found` — позиция не найдена в этом аккаунте

**Примечание:** При создании транзакции автоматически обновляются поля `quantity`, `averageCostBasis` и `totalInvested` позиции.

### Обновить транзакцию

```http
PATCH /investments/transactions/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "quantity": 15,
  "pricePerUnit": 164.00,
  "notes": "Скорректированная покупка"
}
```

Все поля необязательны: `quantity`, `pricePerUnit`, `fee`, `date`, `notes`. Тип и позицию изменить нельзя.

**Ответ** `200 OK` — обновлённая строка транзакции; итоги позиции пересчитываются.

### Удалить транзакцию

```http
DELETE /investments/transactions/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `{ "success": true }`. Удаление мягкое; итоги позиции пересчитываются.

### Получить сводку по портфелю

Возвращает агрегированные метрики портфеля с текущими рыночными ценами.

```http
GET /investments/summary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "summary": {
    "totalValue": 1785.00,
    "totalInvested": 1652.50,
    "totalPnL": 132.50,
    "totalPnLPercent": 8.02,
    "dayChange": 0,
    "dayChangePercent": 0,
    "holdings": [
      {
        "holdingId": "uuid",
        "assetId": "asset-uuid",
        "symbol": "AAPL",
        "name": "Apple Inc",
        "assetType": "stock",
        "quantity": 10,
        "averageCostBasis": 165.25,
        "currentPrice": 178.50,
        "marketValue": 1785.00,
        "totalInvested": 1652.50,
        "pnl": 132.50,
        "pnlPercent": 8.02,
        "dayChange": 0,
        "dayChangePercent": 0,
        "allocationPercent": 100
      }
    ]
  },
  "lastPriceUpdate": "2026-02-14T16:00:00.000Z"
}
```

**Ограничения:** поля дневного изменения всегда равны `0` (цена предыдущего закрытия не запрашивается). Итоги складывают рыночные стоимости как есть, без конвертации валют, поэтому портфель с ценами в разных валютах даёт смешанную сумму.

### Получить аналитику портфеля

Возвращает историю стоимости портфеля с опциональным сравнением с бенчмарком, распределение по типам активов и лидеров роста и падения.

```http
POST /investments/analytics
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "period": "month",
  "benchmark": "SPY"
}
```

**Параметры тела**
| Параметр | Тип | Описание |
|-----------|------|-------------|
| `period` | string | Обязательно: `week`, `month`, `quarter`, `year`, `all` (около 5 лет) |
| `benchmark` | string | Символ бенчмарка (опционально), любой известный поставщику цен, например `SPY`, `QQQ` |

**Ответ** `201 Created`
```json
{
  "performance": {
    "dates": ["2026-01-15", "2026-01-16", "2026-01-17"],
    "values": [1652.50, 1701.00, 1785.00],
    "investedValues": [1652.50, 1652.50, 1652.50],
    "benchmarkValues": [0, 0.45, 1.23],
    "benchmarkName": "SPY"
  },
  "allocation": [
    { "assetType": "stock", "value": 1785.00, "percentage": 100 }
  ],
  "topGainers": [{ "symbol": "AAPL", "pnlPercent": 8.02 }],
  "topLosers": []
}
```

Для каждой прошлой даты берутся сегодняшние количества и вложенная сумма: прошлые транзакции не воспроизводятся. В `topGainers` и `topLosers` — до 5 записей. Без бенчмарка или данных по нему полей `benchmarkValues` и `benchmarkName` нет.

**Значения бенчмарка:** Нормализованные проценты относительно первого дня (benchmarkValues[0] = 0, последующие значения = накопленное изменение в %).

### Получить историю цен актива

```http
GET /investments/holdings/:id/price-history?days=30
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|-----------|------|-------------|
| `days` | number | Количество дней (по умолчанию: 30) |

**Ответ** `200 OK` — цены закрытия, сначала старые
```json
{
  "dates": ["2026-01-15", "2026-01-16"],
  "prices": [178.50, 179.10]
}
```

Если поставщики цен ничего не вернули, используется сохранённая история (`asset_price_history`). `404`, если позиции нет в этом аккаунте.

### Обновить цены

Обновить сохранённые цены всех позиций в портфеле.

```http
POST /investments/refresh-prices
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `201 Created` — `{ "success": true }`

**Примечание:** Обновления по расписанию нет: цены запрашиваются при чтении сводки или вызове этого эндпоинта. Полученная цена хранится в памяти 5 минут, исторический ряд — 24 часа, поэтому обновление в этот промежуток вернёт цену из кэша.

### ИИ-инсайты портфеля

Получение сгенерированных ИИ инсайтов для анализа инвестиционного портфеля. Доступно на всех тарифах подписки. Использует AI-запросы из ежемесячного лимита.

```http
GET /investments/insights?language=ru
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `language` | string | Код языка (`en`, `ru`, `ua`, `de`, `es`, `fr`, `pl`, `pt`, `br`, `be`); любое другое значение даёт английский |

**Ответ** `200 OK`
```json
{
  "insights": [
    {
      "id": "uuid",
      "insightType": "concentration_risk",
      "title": "Высокая концентрация в AAPL",
      "description": "Apple Inc составляет 45% вашего портфеля, что превышает рекомендуемый порог в 25% для концентрации в одном активе.",
      "severity": "warning",
      "chartConfig": {
        "chartType": "donut",
        "title": "Распределение портфеля",
        "data": [
          { "label": "AAPL", "value": 45, "color": "#FF6B6B" },
          { "label": "GOOGL", "value": 30 },
          { "label": "Прочие", "value": 25 }
        ]
      },
      "actionSuggestion": "Рассмотрите диверсификацию, уменьшив долю AAPL до менее 25% от стоимости портфеля.",
      "generatedAt": "2024-01-15T10:30:00Z"
    }
  ],
  "generatedAt": "2024-01-15T10:30:00Z",
  "portfolioSnapshotAt": "2024-01-15T10:30:00Z"
}
```

**Типы инсайтов:**
| Тип | Описание |
|------|-------------|
| `concentration_risk` | Один актив доминирует в портфеле |
| `sector_imbalance` | Портфель сильно смещён в один тип активов |
| `underperformer` | Актив с большим убытком |
| `overperformer` | Актив с большой прибылью |
| `benchmark_deviation` | Доходность портфеля отличается от доходности SPY за месяц |
| `diversification_gap` | Отсутствуют типы активов |
| `cost_basis_alert` | Высокие нереализованные прибыли/убытки |
| `fee_impact` | Комиссии съедают доходность |

Тип и `severity` (`info`, `warning`, `critical`) выбирает модель. Её ориентиры: critical — один актив больше 40%, позиция упала более чем на 30%, один тип активов больше 70%; warning — соответственно 25–40%, 15–30% и 50–70%; остальное — info.

**Примечания:**
- До 5 инсайтов, кэш на аккаунт и язык на 24 часа
- Генерация стоит 2.5 ИИ-кредита, умноженных на коэффициент выбранной пользователем модели; ответ из кэша и пустой портфель бесплатны
- `insights` — пустой массив, если портфель пуст или генерация не удалась
- Доступно на всех тарифах подписки

---

## Отчёты

Все эндпоинты отчётов требуют JWT аутентификацию и заголовок `X-Account-Id`. Для viewer они не закрыты: отчёт принадлежит создавшему его пользователю, и никто другой не увидит его в списке, не скачает и не удалит.

### Сгенерировать отчёт

```http
POST /reports/generate
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "format": "pdf",
  "startDate": "2025-01-01",
  "endDate": "2025-01-31",
  "categoryIds": ["category-uuid-1", "category-uuid-2"],
  "tagIds": ["tag-uuid-1"],
  "projectIds": ["project-uuid-1"],
  "currencyCode": "USD",
  "includeExpenses": true,
  "includeIncomes": true,
  "locale": "ru"
}
```

**Значения format**: `csv`, `pdf`, `excel`

**Ответ** `201 Created`
```json
{
  "reportId": "uuid",
  "status": "completed",
  "downloadUrl": "/reports/uuid/download",
  "fileName": "report_2025-01-01_2025-01-31.pdf",
  "fileSize": 102400
}
```

**Примечания:**
- Все форматы (CSV, PDF, Excel) доступны на всех тарифах подписки
- Аккаунты с `encryptionTier >= 2` получат ответ `403 Forbidden`
- `categoryIds`, `tagIds`, `projectIds`, `currencyCode`, `includeExpenses` и `includeIncomes` — опциональные фильтры; `includeExpenses` и `includeIncomes` по умолчанию `true`
- `currencyCode` оставляет только записи в этой валюте. Итоги считаются в `user.currencyCode` вызывающего; сумма без известного курса в них не входит
- `locale` (необязательно) задаёт язык PDF
- Файлы Excel имеют расширение `.xlsx`
- Доли, которые должны вернуть при разделении чека, показаны в списке, но не входят в итоги

### Список отчётов

```http
GET /reports
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "reports": [
    {
      "id": "uuid",
      "format": "pdf",
      "status": "completed",
      "fileName": "report_2025-01-01_2025-01-31.pdf",
      "fileSize": 102400,
      "createdAt": "2025-02-01T08:00:00Z",
      "expiresAt": "2025-02-08T08:00:00Z"
    }
  ]
}
```

**Примечания:**
- Возвращает последние 20 отчётов пользователя по этому аккаунту вместе с его сводными отчётами по всем аккаунтам
- Отчёты истекают через 7 дней и удаляются ежедневным cron (03:00 UTC)

### Скачать отчёт

```http
GET /reports/:id/download
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — Бинарный файл

`Content-Type` зависит от формата:
| Формат | Content-Type |
|--------|-------------|
| `csv` | `text/csv` |
| `pdf` | `application/pdf` |
| `excel` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` |

Ответ включает заголовок `Content-Disposition: attachment; filename="<fileName>"`. Для неизвестного или истёкшего отчёта — `404`.

### Ежемесячный дайджест

```http
GET /reports/monthly-digest?month=2025-01
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

`month` обязателен, в виде `YYYY-MM` (иначе `400`).

**Ответ** `200 OK`
```json
{
  "digest": {
    "cacheVersion": 2,
    "periodLabel": "2025-01",
    "currencyCode": "USD",
    "totalIncome": 5000.00,
    "totalExpenses": 3200.00,
    "savingsRate": 36.0,
    "topCategories": [
      {
        "categoryId": "uuid",
        "name": "Аренда",
        "amount": 1200.00,
        "percentage": 37.50
      },
      {
        "categoryId": "uuid",
        "name": "Продукты",
        "amount": 850.00,
        "percentage": 26.56
      }
    ],
    "incomeChange": 5.2,
    "expenseChange": -3.1,
    "fxApproximate": false
  },
  "generatedAt": "2025-02-01T08:00:00.000Z"
}
```

**Примечания:**
- Доступно на всех тарифах подписки; `403` для аккаунта с `encryptionTier >= 2`
- Календарный месяц в `user.currencyCode` вызывающего; до 5 главных категорий. Запланированные расходы и доли к возврату при разделении чека не учитываются
- `fxApproximate: true` означает, что сумма без известного курса не учтена
- Закрытый месяц кэшируется на 7 дней; текущий месяц и результат с `fxApproximate` — на 10 минут

### Получить настройки отчётов

```http
GET /reports/preferences
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "weeklyEmailEnabled": false,
  "weeklyEmailDay": 1,
  "monthlyDigestEnabled": true
}
```

### Обновить настройки отчётов

```http
PATCH /reports/preferences
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "weeklyEmailEnabled": true,
  "weeklyEmailDay": 1,
  "monthlyDigestEnabled": true
}
```

**Ответ** `200 OK`
```json
{
  "weeklyEmailEnabled": true,
  "weeklyEmailDay": 1,
  "monthlyDigestEnabled": true
}
```

**Примечания:**
- `weeklyEmailDay` принимает значения `0` (воскресенье) — `6` (суббота)
- Все поля необязательны. Настройки относятся к пользователю, а не к аккаунту, и сохраняются на любом тарифе
- Еженедельное письмо (ежедневный cron в 08:00 UTC, отправка в день `weeklyEmailDay`) получают только пользователи **Business**
- Письмо с месячным дайджестом (ежедневный cron в 09:00 UTC, отправка в день, когда у аккаунта начинается новый месяц) получают только пользователи **Pro** и **Business**
- Оба отправляют по одному письму на аккаунт и пропускают аккаунты с `encryptionTier >= 2`

### Удалить отчёт

```http
DELETE /reports/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `{ "success": true }`; `404` для неизвестного отчёта.

### Отправить еженедельный отчёт сейчас

```http
POST /reports/trigger-weekly
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Немедленно отправляет еженедельный отчёт по e-mail по всем аккаунтам пользователя. **Ответ** `201 Created` — `{ "success": true }`, в том числе когда ничего не отправлено, потому что письмо выключено или у пользователя не Business.

---

## Резервное копирование

Все эндпоинты `/backups` требуют JWT аутентификацию и заголовок `X-Account-Id`. Для viewer закрыто только восстановление. См. `docs/wiki/features/account-backups.md`.

### Экспорт резервной копии

```http
POST /backups/export
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `201 Created` — JSON-файл резервной копии аккаунта в виде вложения. Заголовки `X-Backup-Filename` и `X-Backup-Id` содержат имя файла и id записи в истории.
```json
{
  "version": 1,
  "appVersion": "1.0.0",
  "exportedAt": "2025-02-15T12:00:00.000Z",
  "accountId": "account-uuid",
  "fileName": "backup_1a2b3c4d_2025-02-15.json",
  "encrypted": false,
  "encryptionTier": 0,
  "entityCounts": {
    "expenses": 245,
    "incomes": 24,
    "budgets": 5,
    "categories": 18,
    "tags": 12,
    "projects": 3,
    "walletBalances": 2,
    "currencyExchanges": 4,
    "children": 1
  },
  "data": {
    "expenses": [],
    "incomes": [],
    "budgets": [],
    "categories": [],
    "tags": [],
    "projects": [],
    "walletBalances": [],
    "currencyExchanges": [],
    "children": []
  }
}
```

**Примечания:**
- Доступно на всех тарифах
- Массивы `data` содержат неудалённые записи каждого типа; у расходов есть позиции, теги, разделение по категориям, проекты и привязки к детям
- Не входят: фото чеков, приватные расходы других участников, чеки, пришедшие по e-mail
- Файл больше 50 МБ отклоняется с `400`

### Восстановление из резервной копии

```http
POST /backups/restore
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "data": "{\"version\":1,\"exportedAt\":\"2025-02-15T12:00:00.000Z\",...}",
  "overwrite": false
}
```

**Ответ** `201 Created`
```json
{
  "restoredCounts": {
    "expenses": 240,
    "incomes": 24,
    "categories": 2
  },
  "skippedCounts": {
    "expenses": 5,
    "incomes": 0,
    "categories": 16
  },
  "errors": []
}
```

**Примечания:**
- Закрыто для viewer (403). Оба поля обязательны
- `data` — JSON-строка ранее экспортированной резервной копии; неверный JSON, более новая `version` или отсутствие поля `data` дают `400`
- Запись, которая уже есть в аккаунте (сопоставляется по клиентскому id, а категории, теги и дети — по имени), при `overwrite: false` пропускается, при `true` обновляется. Записи, которых нет в копии, никогда не удаляются
- В счётчиках есть ключи только для типов записей, присутствующих в копии
- Восстановление выполняется целиком или не выполняется вовсе: при ошибке в любой записи всё откатывается, оба счётчика пусты, а `errors` перечисляет ошибки

### История резервных копий

```http
GET /backups/history
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Последние 20 экспортов этого аккаунта, сделанных самим пользователем.

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "version": 1,
    "entityCounts": {
      "expenses": 245,
      "incomes": 24,
      "budgets": 5,
      "categories": 18,
      "tags": 12,
      "projects": 3,
      "walletBalances": 2,
      "currencyExchanges": 4,
      "children": 1
    },
    "encrypted": false,
    "fileSize": 524288,
    "createdAt": "2025-02-15T12:00:00.000Z"
  }
]
```

#### Удалить запись истории

```http
DELETE /backups/history/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Удаляет запись об экспорте, файл которого так и не сохранили. Действует только на собственную запись пользователя, созданную за последний час; остальные не меняются. **Ответ** `200 OK` — `{ "success": true }` в обоих случаях.

### Состояние резервных копий

```http
GET /backups/status
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Нужен для напоминания о резервной копии. **Ответ** `200 OK`:
```json
{
  "lastBackupAt": "2025-02-15T12:00:00.000Z",
  "transactionCount": 269,
  "encryptionTier": 0
}
```

`lastBackupAt` — последний экспорт этого аккаунта пользователем или `null`. `transactionCount` не включает запланированные расходы.

Чтобы выгрузить всё, что сервер хранит о пользователе во всех аккаунтах, используйте [Выгрузить все мои данные](#выгрузить-все-мои-данные).

---

## Подписки и оплата

Наша собственная оплата через Stripe (тарифы Free / Pro / Business). Все маршруты ниже защищены JWT, кроме `redirect` и вебхука. Цены и правила тарифов: `docs/wiki/features/subscription-pricing.md`, `docs/wiki/subscriptions.md`.

### Список тарифов

```http
GET /subscriptions/plans
Authorization: Bearer <token>
```

Цены в `user.currencyCode` или в USD, если для этой валюты нет прайса или не настроены цены в Stripe. **Ответ** — `PlansResponse`: `{ "currency", "symbol", "plans": [ { "tier": "pro", "name", "monthly": { "amount", "display", "priceEnvKey" }, "yearly": { ... }, "monthlyEquivalent", "features": [] } ] }`.

### Текущая подписка

```http
GET /subscriptions/current
Authorization: Bearer <token>
```

**Ответ** — `{ "id", "tier", "status", "currentPeriodStart", "currentPeriodEnd", "cancelAtPeriodEnd", "trialStart", "trialEnd" }`. Строка создаётся при первом чтении (`free`, `active`); незаданных дат в ответе нет.

### Использование

```http
GET /subscriptions/usage
Authorization: Bearer <token>
```

**Ответ** — `{ "tier", "aiRequestsUsed", "aiRequestsLimit", "resetAt", "percentUsed", "isTrialing", "bonusAiRequests" }`. `aiRequestsLimit` включает бонусные запросы и равен `-1`, если лимита нет.

### Создать сессию оплаты

```http
POST /subscriptions/checkout
Authorization: Bearer <token>
Content-Type: application/json

{ "priceId": "STRIPE_PRO_MONTHLY_PRICE_ID_PLN", "successUrl": "https://api.ai-budget.pl/api/v1/subscriptions/redirect?target=budget://subscription/success", "cancelUrl": "https://api.ai-budget.pl/api/v1/subscriptions/redirect?target=budget://subscription/cancel" }
```

`priceId` — это `priceEnvKey` из [списка тарифов](#список-тарифов), а не id цены в Stripe; принимаются только ключи, предложенные для валюты пользователя, и ключи USD. Подписка начинается с 7-дневного пробного периода, для приглашённых пользователей — с 14-дневного.

**Ответ** `201 Created` — `{ "sessionId", "url" }`. `400`, если ключ не предлагался, цена не настроена или подписка уже активна (тогда нужен портал).

### Создать сессию портала оплаты

```http
POST /subscriptions/portal
Authorization: Bearer <token>
Content-Type: application/json

{ "returnUrl": "https://..." }
```

**Ответ** `201 Created` — `{ "url" }`.

### Редирект после оплаты

```http
GET /subscriptions/redirect?target=budget://subscription/success
```

Публичный. Stripe требует return URL с `https://`, поэтому этот маршрут перенаправляет на deep-ссылку приложения. Принимаются только `budget://subscription/success`, `budget://subscription/cancel` и `budget://subscription`; всё остальное перенаправляется на `budget://subscription`.

### Вебхук Stripe

```http
POST /webhooks/stripe
Stripe-Signature: t=...,v1=...
```

Без префикса `/api/v1`. Проверяется по сырому телу (`400` при отсутствующей или неверной подписи). Обрабатывает `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.paid`, `invoice.payment_succeeded` и `invoice.payment_failed`; остальные события игнорируются. **Ответ** `201 Created` — `{ "received": true }`. Что меняет каждое событие: `docs/wiki/features/stripe-subscription-lifecycle.md`.

---

## Менеджер подписок

Собственные регулярные платежи пользователя (Netflix, спортзал и т. п.) — **не** наша оплата через Stripe. JWT + контекст аккаунта. См. `docs/wiki/features/subscription-manager.md`.

```http
GET /user-subscriptions
POST /user-subscriptions
PATCH /user-subscriptions/:id
DELETE /user-subscriptions/:id
```

Запись закрыта для viewer; `DELETE` возвращает `204`. Тело создания:
```json
{
  "name": "Netflix",
  "amount": 43.00,
  "currencyCode": "PLN",
  "billingCycle": "monthly",
  "nextRenewalDate": "2026-10-05",
  "categoryId": "uuid",
  "notes": "Семейный тариф",
  "detectedFrom": "Netflix"
}
```

`categoryId`, `notes` и `detectedFrom` (продавец, по которому предложили подписку) необязательны, как и поля полиса `policyType`, `policyNumber`, `policyRenewalDate` и `vehicleId` (см. ниже). `billingCycle`: `weekly`, `monthly`, `quarterly`, `yearly`. `PATCH` принимает те же поля, кроме `detectedFrom`, плюс `isActive` и `cancelledAt`; `categoryId: null` очищает категорию. При `isActive: false` проставляется `cancelledAt` (по умолчанию сегодня); при повторном включении дата очищается, а прошедшая `nextRenewalDate` сдвигается вперёд.

`GET` возвращает сначала активные подписки, затем по `nextRenewalDate`. Кроме сохранённых полей у каждой есть `monthlyEquivalent`, `daysUntilRenewal` и `renewalDate` (следующее продление полиса или `null`).

Ежедневный cron (08:00 UTC) записывает каждое наступившее продление как расход и сдвигает `nextRenewalDate` в одной транзакции, по одному периоду за запуск. Другой (09:00 UTC) напоминает участникам за 3 дня до продления.

### Страховые полисы

Полис — это подписка с `policyType`: `home`, `health`, `life`, `travel`, `pet`, `car`, `other`. `vehicleId` принимается только у полиса `car` и должен быть автомобилем этого аккаунта (иначе `400`). Cron (09:15 UTC) напоминает участникам за 30 и за 7 дней до продления полиса. См. `docs/wiki/features/insurance-policies.md`.

| Метод | Путь | Описание |
|---|---|---|
| `GET` | `/user-subscriptions/insurance-summary` | Стоимость активных полисов за год в `user.currencyCode` и её доля в доходе за последние 12 месяцев |
| `GET` | `/user-subscriptions/:id/record` | Файлы, страховые случаи и итоги по одному полису (`PolicyRecord`) |
| `POST` | `/user-subscriptions/:id/documents` | Прикрепить файл: `{ "name", "mimeType", "dataBase64" }` |
| `GET` | `/user-subscriptions/:id/documents/:docId` | Один файл с содержимым в `dataBase64` |
| `DELETE` | `/user-subscriptions/:id/documents/:docId` | Удалить файл — `{ "success": true }` |
| `POST` | `/user-subscriptions/:id/claims` | Добавить страховой случай: `{ "date", "amount", "status", "note", "incomeId" }` |
| `PATCH` | `/user-subscriptions/:id/claims/:claimId` | Изменить страховой случай; все поля необязательны |
| `DELETE` | `/user-subscriptions/:id/claims/:claimId` | Удалить страховой случай — `{ "success": true }` |

Запись закрыта для viewer. Ответ сводки:
```json
{
  "currencyCode": "PLN",
  "yearlyTotal": 3240.00,
  "policyCount": 3,
  "excludedCount": 0,
  "incomeLast12Months": 96000.00,
  "incomeShare": 3.4,
  "fxApproximate": false
}
```

- `excludedCount` — число полисов без известного курса. `incomeShare` — процент или `null`, если дохода нет или часть его не удалось пересчитать
- **Файлы:** PDF, JPEG, PNG или WebP, до 5 МБ каждый и до 5 на полис (`409` `documents_limit`). Коды `400`: `document_name`, `document_mime`, `document_empty`, `document_size`, а также `not_a_policy` для подписки без `policyType`. Аккаунт с шифрованием (`encryptionTier >= 1`) файлов не принимает (`409` `documents_encrypted`)
- **Страховые случаи:** `date` и `amount` (от 0.01) обязательны; валюта берётся у полиса. `status`: `sent` (по умолчанию), `paid`, `rejected`. `note` — до 500 символов, в аккаунте с шифрованием отклоняется (`409` `claim_note_encrypted`). `incomeId` связывает выплату; он сохраняется только при `paid`, должен быть доходом этого аккаунта, не долгом (`400` `unknown_income`), и один доход может закрыть только один случай (`409` `claim_income_used`)

---

## Детали использования

#### Получить детали использования

```
GET /subscriptions/usage/details?month=3&year=2026
```

Возвращает детальную разбивку использования AI за конкретный месяц.

**Параметры запроса:**

| Параметр | Тип | Обязательный | Описание |
|---|---|---|---|
| `month` | number | Нет | Месяц (1-12), по умолчанию текущий |
| `year` | number | Нет | Год, по умолчанию текущий |

**Ответ:**
```json
{
  "month": 3,
  "year": 2026,
  "totalCost": 24.5,
  "totalRequests": 15,
  "summary": [
    { "feature": "chat", "count": 8, "totalCost": 8.0 },
    { "feature": "story", "count": 2, "totalCost": 6.0 }
  ],
  "logs": [
    { "id": "uuid", "feature": "chat", "cost": 1.0, "date": "2026-03-15T10:30:00.000Z" }
  ]
}
```

Пример сокращён: `totalCost` и `totalRequests` считаются по всем строкам `logs`. `summary` отсортирован по стоимости. Возврат — строка с отрицательным `cost`.

---

## Рефералы

Все реферальные эндпоинты требуют JWT. Заголовок `X-Account-Id` не нужен.

### Мой реферальный код

```http
GET /referrals/my-code
Authorization: Bearer <access_token>
```

**Ответ:**
```json
{
  "code": "AB3XK7"
}
```

При первом вызове генерирует уникальный 6-символьный код, при последующих возвращает существующий.

### Статистика рефералов

```http
GET /referrals/stats
Authorization: Bearer <access_token>
```

**Ответ:**
```json
{
  "referralCode": "AB3XK7",
  "totalReferrals": 3,
  "qualifiedReferrals": 1,
  "pendingReferrals": 2,
  "bonusAiRequests": 30,
  "nextMilestone": {
    "count": 5,
    "reward": "free_pro_month"
  }
}
```

`nextMilestone` равен `null`, когда все рубежи достигнуты.

Рубежи:
- 5 квалифицированных рефералов → `free_pro_month` (промокод Stripe приходит по e-mail; нужен `STRIPE_REFERRAL_COUPON_ID`, иначе ничего не отправляется)
- 10 квалифицированных рефералов → `ambassador_badge` (только имя `reward` в этом ответе; сервер ничего за него не начисляет)

### Список рефералов

```http
GET /referrals/list
Authorization: Bearer <access_token>
```

**Ответ:**
```json
[
  {
    "id": "uuid",
    "referredName": "Jane Doe",
    "status": "qualified",
    "createdAt": "2026-03-28T10:00:00.000Z",
    "qualifiedAt": "2026-04-04T03:00:00.000Z"
  }
]
```

**Статусы рефералов:**
| Статус | Описание |
|---|---|
| `pending` | Зарегистрирован, ждёт 7 дней + подтверждения активности (аккаунт активен и синхронизировался за последние 7 дней) |
| `qualified` | Активность подтверждена, пригласившему начислено +30 AI-запросов |
| `expired` | Прошло 30 дней без квалификации |

Ежедневный cron (03:00 UTC) переводит ожидающие рефералы в один из двух других статусов.

### Реферальный код при регистрации

Реферальный код применяется при регистрации через необязательное поле `referralCode` (4–10 заглавных латинских букв и цифр, иначе `400`). Регистрация через `POST /auth/google` тоже его принимает:

```http
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "securePassword123",
  "name": "Jane Doe",
  "referralCode": "AB3XK7"
}
```

При валидном коде:
- создаётся запись реферала со статусом `pending`
- пригласивший получает push-уведомление

Неизвестный код игнорируется: регистрация всё равно проходит.

---

## Оповещения об аномалиях

Проактивные оповещения, генерируемые автоматически при записи расходов и после коммита импорта. Все эндпоинты требуют JWT + заголовок `X-Account-Id`.

**Типы оповещений:**
| Тип | Описание |
|-----|----------|
| `category_spike` | Сумма по категории за текущий календарный месяц (в разрезе валюты) на ≥30% выше среднего за три предыдущих месяца (расходы должны быть хотя бы в двух из них) |
| `price_increase` | Отслеживаемая подписка или серия `recurringId` списывает **более чем на 10%** больше прежнего (та же валюта) |
| `duplicate_charge` | Тот же плательщик (мерчант, либо описание, если мерчанта нет) + сумма + валюта в пределах **±1 календарного дня** (пары из одного импорта исключены). Скан чека и банковское уведомление или внесённый вручную расход за ту же покупку сопоставляются по получателю менее строго, и оповещение предлагает объединение |
| `recurring_suggestion` | 3+ списания одинаковой суммы у неотслеживаемого мерчанта с регулярным интервалом (месяц 25–35 д / неделя 6–8 д) — возможная неотслеживаемая подписка |
| `possible_merge` | Тот же получатель в пределах ±1 календарного дня, но в **другой валюте** — возможно, одна покупка записана дважды |
| `price_overcharge` | Позиция чека стоит дороже собственной медианной цены пользователя за этот товар в этом магазине ([проверка цен по чеку](./ARCHITECTURE.md#проверка-цен-по-чеку)). **Только в ленте — никогда не отправляется push** (`skipPush: true`); записывается только при `RECEIPT_CHECK_ALERTS_ENABLED=true` |

**Генерация:** Оповещения создаются **fire-and-forget** при создании расхода (ручной/голосовой/OCR и все боты, плюс синхронизация мобильного) и после коммита импорта (bank/Wise). Дедупликация через детерминированный `dedupKey` (`@@unique([accountId, dedupKey])`), поэтому одно событие не создаёт повторных строк. При импорте не проверяются `duplicate_charge`, `possible_merge` и `price_overcharge`. По приватному расходу оповещений нет, а удаление расхода скрывает оповещения о нём. См. `docs/wiki/features/anomaly-alerts.md`.

**Push-уведомления:** отправляются с типом `spending_anomaly`, управляются настройкой `anomalyAlerts` (`GET/PATCH /users/me/notification-preferences`), ограничены 3 пушами на аккаунт в календарные сутки (UTC). Их получает пользователь, записавший расход. Исключение — `price_overcharge`: он записывается в ленту, но никогда не отправляется push, поскольку уведомление, пришедшее уже после того, как пользователь ушёл из магазина, бесполезно.

### Список оповещений

Возвращает последние 50 неотклонённых оповещений аккаунта (сначала новые) и количество непрочитанных.

```http
GET /alerts?unread=true
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | Описание |
|----------|-----|----------|
| `unread` | boolean | Если `true` — возвращает только оповещения, где `readAt` равен null (необязательно) |

**Ответ** `200 OK`
```json
{
  "alerts": [
    {
      "id": "uuid",
      "accountId": "account-uuid",
      "userId": "user-uuid",
      "type": "category_spike",
      "params": {
        "categoryId": "category-uuid",
        "categoryName": "Еда и рестораны",
        "percent": 78
      },
      "expenseId": "expense-uuid",
      "categoryId": "category-uuid",
      "readAt": null,
      "dismissedAt": null,
      "createdAt": "2026-06-10T14:22:00Z"
    }
  ],
  "unreadCount": 3
}
```

**Поля `params` по типу:**
| Тип | Ключевые поля |
|-----|--------------|
| `category_spike` | `categoryId`, `categoryName`, `percent` |
| `price_increase` | `merchant`, `oldAmount`, `newAmount`, `currencyCode`, `percent` |
| `duplicate_charge` | `merchant`, `amount`, `currencyCode`, `otherExpenseId`, `suggestMerge` (`true`, только когда предлагается объединение) |
| `recurring_suggestion` | `merchant`, `amount`, `currencyCode`, `cycle` (`monthly` \| `weekly`) |
| `possible_merge` | `expenseId`, `otherExpenseId`, `merchant`, `currencyA`, `amountA`, `currencyB`, `amountB` |
| `price_overcharge` | `merchant`, `currencyCode`, `totalAmount` (строка, сумма всех `findings` этого чека), `findings` (`ReceiptCheckFinding[]`, см. [Сканирование чека](#сканирование-чека)) |

Суммы в `params` — строки с двумя знаками после запятой.

### Сводка проверки цен

Сколько проверка цен по чеку **нашла** сверх обычных цен пользователя с начала текущего календарного года. Приводит в действие строку «Найдено X сверх ваших обычных цен в этом году» на вкладке Аналитика. Объявлен до маршрутов `:id` в этом контроллере (то же правило порядка маршрутов, что и для `bulk`/`read-all` в других местах этого API).

```http
GET /alerts/price-check-summary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{
  "totalsByCurrency": { "PLN": 42.50, "EUR": 6.20 },
  "alertCount": 5,
  "since": "2026-01-01"
}
```

- **`totalsByCurrency`** — сумма `overpaidAmount` по всем неотклонённым оповещениям `price_overcharge`, созданным в этом году, в разрезе кода валюты. **Намеренно карта по валютам, а не одно число**: эта функция нигде не конвертирует валюты, поэтому единый смешанный итог потребовал бы конвертации по курсу, которую она принципиально не делает — сложение итога в PLN с итогом в EUR исказило бы оба значения.
- **`alertCount`** — количество учтённых оповещений `price_overcharge` (по одному на чек; чек с несколькими отмеченными позициями всё равно считается одним оповещением, поскольку все его позиции хранятся в одном массиве `findings`).
- **`since`** — начало окна: всегда `YYYY-01-01` текущего календарного года по UTC, а не скользящее окно в 365 дней.

Поскольку оповещения `price_overcharge` создаются только при `RECEIPT_CHECK_ALERTS_ENABLED=true` (см. [ARCHITECTURE.md](./ARCHITECTURE.md#проверка-цен-по-чеку)), при выключенном флаге этот эндпоинт возвращает `{ "totalsByCurrency": {}, "alertCount": 0, "since": "..." }`, даже если чеки с находками сканировались — сами находки при этом всё равно отображаются на экране подтверждения скана и в сводной строке ботов независимо от флага.

### Отметить все оповещения прочитанными

Отмечает все непрочитанные оповещения аккаунта как прочитанные. **Роль viewer заблокирована** (403).

```http
PATCH /alerts/read-all
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{ "success": true, "updated": 3 }
```

### Отметить одно оповещение прочитанным

Отмечает одно оповещение как прочитанное. **Роль viewer заблокирована** (403).

```http
PATCH /alerts/:id/read
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
{ "success": true, "updated": 1 }
```

`updated` равно `0`, если оповещение неизвестно или уже прочитано; ответа `404` нет.

### Скрыть оповещение

Мягко скрывает оповещение (устанавливает `dismissedAt`). Скрытые оповещения исключаются из `GET /alerts`. **Роль viewer заблокирована** (403).

```http
DELETE /alerts/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `{ "success": true, "updated": 1 }` (для неизвестного оповещения `updated` равно `0`)

### «Для меня это нормально»

Скрывает оповещение и отключает дальнейшие оповещения того же типа по тому же предмету: категории для `category_spike`, продавцу для остальных типов.

| Метод | Путь | Описание |
|---|---|---|
| `POST` | `/alerts/:id/normal` | Отключить и скрыть. `201` `{ "success": true }`; `404` для неизвестного оповещения, `400`, если в нём нет ни продавца, ни категории |
| `GET` | `/alerts/suppressions` | Отключённые предметы, сначала новые: `[{ "id", "accountId", "type", "subjectKey", "label", "createdByUserId", "createdAt" }]` |
| `DELETE` | `/alerts/suppressions/:id` | Включить снова — `{ "success": true }`; `404` если не найдено |

`POST` и `DELETE` закрыты для viewer.

### Настройки уведомлений

Поле `anomalyAlerts` входит в стандартный объект настроек уведомлений:

```http
GET /users/me/notification-preferences
Authorization: Bearer <token>
```

**Ответ** `200 OK`
```json
{
  "nudgesPausedUntil": null,
  "budgetAlerts": true,
  "sharedAccountActivity": true,
  "debtReminders": true,
  "recurringExpenses": true,
  "subscriptionRenewals": true,
  "anomalyAlerts": true,
  "trackingGap": true,
  "purchaseRequests": true,
  "tripSettleUp": true,
  "shoppingReminders": true,
  "shoppingDeals": true,
  "inflationShield": true,
  "monthlyWrapped": true,
  "monthEndCloseout": true,
  "groupActivity": true,
  "groupReminders": true,
  "leafletPromos": true,
  "quietHoursEnabled": false,
  "quietHoursStart": 1320,
  "quietHoursEnd": 480
}
```

`quietHoursStart` и `quietHoursEnd` — минуты от начала суток (0–1439).

```http
PATCH /users/me/notification-preferences
Authorization: Bearer <token>
Content-Type: application/json

{
  "anomalyAlerts": false
}
```

**Ответ** `200 OK` — обновлённый объект настроек.

**DTO** (`packages/shared-types/src/dto/receipt-check.ts`): `ReceiptCheckFinding`, `PriceCheckSummary`.

---

## История цен

Персональный индекс инфляции — отслеживает изменение цен на отдельные товарные позиции из чеков OCR с течением времени; рассчитывается как индекс Ласпейреса. См. `docs/wiki/features/personal-inflation-index.md`. Все эндпоинты требуют `Authorization: Bearer <token>` + заголовок `X-Account-Id`. Ограничений по тарифному плану нет — доступно на бесплатном тарифе.

### Получить индекс инфляции

Возвращает индекс цен Ласпейреса по отслеживаемым товарам аккаунта за запрошенный период. Кешируется в Redis под ключом `ph:{accountId}:{period}` с TTL 300 секунд.

```http
GET /price-history?period=6m
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Параметры запроса**
| Параметр | Тип | По умолчанию | Описание |
|-----------|------|---------|-------------|
| `period` | `3m` \| `6m` \| `12m` \| `all` | `6m` | Всё окно; его ранняя часть сравнивается с поздней. Неизвестное значение означает `6m` |

**Ответ** `200 OK` (пример сокращён)
```json
{
  "inflationIndex": 8.7,
  "period": "6m",
  "productCount": 24,
  "currency": "PLN",
  "products": [
    {
      "rawName": "MLEKO 1L ŁACIATE",
      "canonicalName": "Молоко 1L",
      "priceChangePct": 8.7,
      "currentAvgPrice": 3.49,
      "baseAvgPrice": 3.21,
      "currency": "PLN",
      "purchaseCount": 9,
      "stores": [
        { "merchantName": "Biedronka", "latestPrice": 3.39, "latestDate": "2026-06-20", "perUnit": { "price": 3.39, "unit": "l" } }
      ],
      "pricePoints": [
        { "itemId": "item-uuid", "date": "2026-06-20", "price": 3.39, "paidPrice": 2.99, "merchant": "Biedronka", "perUnit": { "price": 3.39, "unit": "l" } }
      ]
    }
  ]
}
```

- `inflationIndex` — процент или `null`, если товаров, купленных в обеих частях окна, меньше 3. Товары, купленные только в одной части, не учитываются
- Используются только покупки в самой частой валюте аккаунта; конвертации нет
- Цены — за единицу, до скидки на позицию. `paidPrice` есть, если на позицию была скидка, `perUnit` — если известен размер упаковки, `sizeVariants` — если покупались разные размеры товара

### Список товаров

Возвращает список уникальных канонических товаров, отслеживаемых в аккаунте, начиная с самых частых.

```http
GET /price-history/products
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`
```json
[
  {
    "rawName": "MLEKO 1L ŁACIATE",
    "rawNames": ["MLEKO 1L ŁACIATE", "Mleko Łaciate 1L"],
    "canonicalName": "Молоко 1L",
    "purchaseCount": 9,
    "lastSeen": "2026-06-28"
  }
]
```

`rawNames` — все имена, объединённые в этот товар; игнорируемых товаров в списке нет.

### Создать/обновить псевдоним товара

Сопоставляет исходное имя товара с каноническим именем (создаёт или обновляет запись в `product_aliases`). **Роль viewer заблокирована** (403).

```http
PATCH /price-history/products/alias
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "rawName": "MLEKO 1L ŁACIATE",
  "canonicalName": "Молоко 1L"
}
```

**Ответ** `200 OK`, пустое тело.

### Удалить псевдоним товара

Удаляет соответствие rawName → canonicalName из таблицы `product_aliases`. **Роль viewer заблокирована** (403).

```http
DELETE /price-history/products/alias/:rawName
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK`, пустое тело, в том числе когда такого псевдонима не было.

### Объединить варианты товара

Связывает несколько исходных имён с одним каноническим, записывая псевдоним для каждого; сами позиции чеков не меняются. **Роль viewer заблокирована** (403).

```http
POST /price-history/products/merge
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "rawNames": ["MLEKO 1L ŁACIATE", "Mleko Łaciate 1L"],
  "canonicalName": "Молоко 1L"
}
```

В `rawNames` — от 1 до 50 имён.

**Ответ** `201 Created`, пустое тело.

**DTO** (`packages/shared-types/src/dto/price-history.ts`): `PriceHistoryResponse`, `PriceHistoryProduct`, `StoreLatestPrice`, `ProductListItem`, `UpsertAliasDto`, `MergeProductsDto`.

### Детали продукта

```http
GET /price-history/products/:canonicalName/detail
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Полная история покупок одного продукта, без ограничения базовым/текущим окном индекса инфляции.

**Ответ** `200 OK` — один `PriceHistoryProduct`, как в массиве `products` индекса инфляции.

### Игнорировать продукт

```http
POST /price-history/products/ignore/:rawName
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer. Прекращает отслеживание сырого имени из OCR (например, пакета или строки залога). **Ответ** `201 Created`, пустое тело. Чтобы снова отслеживать товар, [удалите псевдоним](#удалить-псевдоним-товара).

### Удалить ценовую точку

```http
DELETE /price-history/price-points/:itemId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer. Исключает цену одной позиции чека из отслеживания, очищая её каноническое имя. **Ответ** `200 OK`, пустое тело.

### Переанализировать названия продуктов с AI

```http
POST /price-history/products/backfill-ai
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer. Заново генерирует канонические имена для однословных или отсутствующих записей; пользовательский псевдоним никогда не перезаписывается. За один вызов — не более 500 разных описаний. **Ответ** `201 Created` — `{ "updatedCount": 14 }`. См. `docs/wiki/features/personal-inflation-index.md`.

### Цены сообщества

```http
GET /price-history/community?product=Milk%201L&region=PL-14&period=1w
GET /price-history/community/products?q=mil
GET /price-history/community/map?product=Milk%201L&region=PL-14&period=4w
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Доступно на всех тарифах. Для чтения оба флага — `COMMUNITY_PRICE_READ_ENABLED` и `COMMUNITY_CORRELATION_ENABLED` — должны быть `true` (каждый по умолчанию выключен), иначе ответы пустые. Ограничение — 60 запросов в минуту на пользователя, общее для трёх маршрутов. `period` — `1w` (по умолчанию) или `4w`; `product` — точное имя товара из поиска; `region` необязателен; в `q` нужно не менее 2 символов. Это k-анонимизированные цены из сканов чеков всех участвующих аккаунтов; таблица наблюдений не хранит ни аккаунт, ни пользователя, ни координаты покупателя.

**Ответ** `200 OK`: `CommunityPriceResponse` (`product`, `region`, `currency`, `period`, `weekLabel`, `stores[]`), `CommunityProductSearchItem[]` (`canonicalName`, `regionsAvailable`) и `CommunityPriceMapPoint[]` (`merchantName`, `lat`, `lng`, `medianPrice`, `currencyCode`, `receiptCount`, `isCheapest`). См. `docs/wiki/features/community-prices.md`.

---

## Список покупок

Общие offline-first списки покупок, а также подсказки о повторной покупке/скидках и Pro-функция сравнения корзины «где дешевле», построенные на корпусе истории цен по чекам. См. `docs/wiki/features/shopping-list.md`. Все эндпоинты требуют JWT + заголовок `X-Account-Id` (`JwtAuthGuard + AccountContextGuard`).

Списки и позиции адресуются по **серверному PK или локальному `clientId`** мобильного клиента (разрешается через `OR: [{ id }, { clientId }]`), поэтому offline-first клиенты могут работать со строками, созданными до синхронизации. Запись позиций коллаборативна — она **не** защищена `ViewerBlockGuard` (наблюдатели могут отмечать/добавлять позиции); роль editor или owner нужна только для `DELETE /shopping-list/:id`, удаления шаблона и гостевой ссылки. Для неизвестного списка, позиции или шаблона ответ `404`, кроме очистки отмеченных позиций.

### Список списков

```http
GET /shopping-list
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Возвращает все неудалённые списки аккаунта, каждый с его неудалёнными `items`. Список по умолчанию лениво создаётся, когда у аккаунта нет ни одного списка, даже архивного; **архивированные списки включаются** (чтобы архивацию с другого устройства можно было отличить от удаления).

**Ответ** `200 OK`
```json
[
  {
    "id": "uuid",
    "accountId": "account-uuid",
    "clientId": "default-account-uuid",
    "name": "My List",
    "isDefault": true,
    "isArchived": false,
    "sortOrder": 0,
    "createdByUserId": "user-uuid",
    "budgetCap": 200.00,
    "items": [
      {
        "id": "item-uuid",
        "shoppingListId": "uuid",
        "clientId": "client-item-uuid",
        "canonicalName": "Milk 1L",
        "rawLabel": "Milk",
        "quantity": 1,
        "unitPrice": 3.49,
        "note": null,
        "isChecked": false,
        "addedByUserId": "user-uuid",
        "sortOrder": 0
      }
    ]
  }
]
```

`unitPrice` и `budgetCap` (предел расходов на поход) указаны в валюте аккаунта; `null`, если не заданы.

### Создать список

```http
POST /shopping-list
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "clientId": "client-generated-uuid", "name": "Groceries" }
```

Идемпотентно по `clientId` — повторное создание возвращает существующий список (безопасно при offline-повторе).

**Ответ** `201 Created` — созданный (или существующий) список.

### Обновить список

```http
PATCH /shopping-list/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "name": "Weekly Groceries", "isArchived": false, "sortOrder": 1, "budgetCap": 200 }
```

`:id` может быть серверным PK или локальным `clientId`. Все поля тела опциональны; `budgetCap: null` убирает предел. **Ответ** `200 OK` — обновлённый список.

### Удалить список

```http
DELETE /shopping-list/:id
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Мягко удаляет список и его позиции. **Роль viewer заблокирована** (403, `ViewerBlockGuard`). **Ответ** `200 OK`, пустое тело.

### Добавить позицию

```http
POST /shopping-list/:id/items
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "clientId": "client-item-uuid",
  "rawLabel": "Milk",
  "canonicalName": "Milk 1L",
  "quantity": 1,
  "unitPrice": 3.49,
  "note": "2% only",
  "linkUrl": "https://shop.example/milk"
}
```

`"linkUrl"` (http/https, до 2048 символов) — страница товара. `:id` = PK списка или `clientId`. `clientId` и `rawLabel` обязательны; `quantity` по умолчанию `1`. Идемпотентно по `clientId` позиции (восстанавливает мягко удалённую строку). Коллаборативно — **не** блокируется для viewer.

**Ответ** `201 Created` — созданная позиция.

### Обновить позицию

```http
PATCH /shopping-list/items/:itemId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "isChecked": true, "quantity": 2, "unitPrice": 3.49, "rawLabel": "Milk", "note": null, "linkUrl": null, "sortOrder": 3 }
```

`:itemId` = PK позиции или `clientId`. Все поля тела опциональны; `unitPrice: null` убирает цену. **Ответ** `200 OK` — обновлённая позиция. Коллаборативно — **не** блокируется для viewer.

### Удалить позицию

```http
DELETE /shopping-list/items/:itemId
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Мягко удаляет позицию. **Ответ** `200 OK`, пустое тело. Коллаборативно — **не** блокируется для viewer.

### Фото позиции

```http
POST /shopping-list/items/:itemId/photo
GET /shopping-list/items/:itemId/photo
DELETE /shopping-list/items/:itemId/photo
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "photoKey": "client-uuid", "imageBase64": "<JPEG, PNG или WebP, до 1,5 МБ>" }
```

Одно фото на позицию; сама позиция несёт только `photoKey`, который меняется вместе со снимком, поэтому клиент кеширует по нему. `POST` ставит или заменяет фото и отвечает `{ "photoKey" }`; `GET` отвечает `{ "photoKey", "mimeType", "imageBase64" }` или `404`; `DELETE` убирает его. `400 photo_format` / `photo_size` — файл не такое изображение или слишком большой; `409 photo_encrypted` — аккаунт с шифрованием. Удаление позиции удаляет и фото. Совместная операция — viewer **не** блокируется.

### Очистить отмеченные позиции

```http
POST /shopping-list/:id/clear-checked
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Мягко удаляет все отмеченные позиции списка; для неизвестного списка — `cleared: 0`.

**Ответ** `201 Created`
```json
{ "cleared": 3 }
```

### Подсказки о повторной покупке

```http
GET /shopping-list/suggestions
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Бесплатно.** Предсказывает, какие товары пора купить снова, по истории покупок из чеков — `predictRestock` вычисляет медианный интервал между покупками каждого канонического товара (нужно ≥3 покупок) и возвращает товары, срок повторной покупки которых наступил/просрочен, исключая товары, уже находящиеся в каком-либо списке.

**Ответ** `200 OK`
```json
[
  {
    "canonicalName": "Milk 1L",
    "lastPurchase": "2026-06-20",
    "medianGapDays": 7,
    "dueInDays": -2,
    "purchaseCount": 9
  }
]
```

### Скидки

```http
GET /shopping-list/deals
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Бесплатно.** Показывает недавние падения цен — `detectDeals` отмечает магазин, чья последняя цена за единицу товара за последние 14 дней на ≥15% ниже 90-дневного среднего по этому товару (нужно не менее 3 покупок), исключая товары, уже находящиеся в каком-либо списке.

**Ответ** `200 OK`
```json
[
  {
    "canonicalName": "Coffee 500g",
    "merchant": "Biedronka",
    "price": 18.99,
    "avgPrice": 23.50,
    "dropPct": 19,
    "currency": "PLN"
  }
]
```

### Подсказка цены

```http
GET /shopping-list/price-hint?name=Milk%201L
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Бесплатно.** Последняя цена за единицу товара по чеку, чтобы заранее заполнить цену позиции. `name` (обязательно, до 200 символов) — каноническое имя товара; псевдонимы учитываются. Берутся только чеки в валюте аккаунта, позиции со сквозным шифрованием пропускаются.

**Ответ** `200 OK`; если такой покупки нет — пустое тело
```json
{ "unitPrice": 3.49, "merchant": "Biedronka", "date": "2026-06-28" }
```

### Сравнение корзины (Pro)

```http
POST /price-history/basket
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "items": [
    { "canonicalName": "Milk 1L", "quantity": 2 },
    { "canonicalName": "Coffee 500g", "quantity": 1 }
  ],
  "lat": 52.2297,
  "lng": 21.0122
}
```

**Только для Pro** (`SubscriptionTierGuard` + `@RequireTier('pro')`; Business также проходит). Оценивает стоимость корзины в каждом магазине, по которому у аккаунта есть чеки — `computeBasket` берёт последнюю цену за единицу товара в каждом магазине, выставляет бейдж «самый дешёвый» с учётом покрытия (полное покрытие, иначе лучший магазин с покрытием ≥80%) и помечает устаревшие цены (старше 90 дней). Используется только самая частая валюта этих товаров. `lat`/`lng` опциональны; когда переданы (и не `0,0`), каждый магазин получает `distanceKm` и флаг `nearby` через формулу гаверсинусов (`nearby` — в пределах 5 км), где координаты магазина берутся из самого недавнего гео-помеченного расхода по этому продавцу.

**Параметры тела**
| Поле | Тип | Описание |
|------|-----|----------|
| `items` | array | Обязательно. 1–100 записей `{ canonicalName, quantity }` |
| `lat` | number | Опционально. Широта точки (−90…90) для расстояния до магазинов |
| `lng` | number | Опционально. Долгота точки (−180…180) для расстояния до магазинов |

**Ответ** `201 Created`
```json
{
  "currency": "PLN",
  "stores": [
    {
      "merchantName": "Biedronka",
      "estimatedTotal": 25.77,
      "coveredItems": 2,
      "totalItems": 2,
      "missingItems": [],
      "hasStale": false,
      "isCheapest": true,
      "distanceKm": 1.3,
      "nearby": true,
      "lat": 52.231,
      "lng": 21.010
    }
  ],
  "perItemCheapest": [
    { "canonicalName": "Milk 1L", "cheapestStore": "Biedronka", "price": 3.39 },
    { "canonicalName": "Coffee 500g", "cheapestStore": "Biedronka", "price": 18.99 }
  ],
  "missingEverywhere": []
}
```

**DTO** (`packages/shared-types/src/dto/shopping-list.ts`, `.../price-history.ts`): `ShoppingList`, `ShoppingListItem`, `CreateShoppingListDto`, `UpdateShoppingListDto`, `CreateShoppingListItemDto`, `UpdateShoppingListItemDto`, `RestockSuggestion`, `DealSuggestion`, `ShoppingItemPriceHint`, `BasketCompareRequestDto`, `BasketCompareResponse`.

### Шаблоны («мои еженедельные покупки»)

Переиспользуемые наборы позиций, которые можно добавить в любой список. JWT + контекст аккаунта; закрыт для viewer только `DELETE` (как и у списков). Объявлены до динамических маршрутов `:id`. Типы: `packages/shared-types/src/dto/shopping-list.ts`.

```http
GET /shopping-list/templates
```
**Ответ** — `ShoppingListTemplate[]`: `{ "id", "accountId", "name", "sortOrder", "createdByUserId", "items": [ { "id", "templateId", "canonicalName", "rawLabel", "sortOrder" } ] }`.

```http
POST /shopping-list/templates
Content-Type: application/json

{ "name": "Еженедельные покупки", "items": [ { "rawLabel": "Молоко", "canonicalName": "milk" }, { "rawLabel": "Хлеб" } ] }
```
`name` — до 60 символов, от 1 до 200 позиций, каждый `rawLabel` — до 120 символов. Не более 20 шаблонов на аккаунт (`400`). **Ответ** `201 Created` — шаблон.

```http
POST /shopping-list/templates/:templateId/apply
Content-Type: application/json

{ "listId": "uuid" }
```
**Ответ** `201 Created` — `{ "listId", "listName", "addedLabels": [], "skippedLabels": [] }` (позиции, уже присутствующие в списке, пропускаются).

```http
PATCH /shopping-list/templates/:templateId
Content-Type: application/json

{ "name": "Закупка в субботу" }
```
**Ответ** `200 OK` — шаблон; изменить можно только имя.

```http
DELETE /shopping-list/templates/:templateId
```
**Ответ** `200 OK`, пустое тело.

### Гостевая ссылка на список

```http
POST /shopping-list/:id/guest-link
DELETE /shopping-list/:id/guest-link
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Закрыто для viewer. `POST` возвращает `201 Created` — `{ "token", "url" }` (идемпотентно — возвращается существующая ссылка); `DELETE` отзывает её (`200 OK`, пустое тело).

### Гостевая страница списка — без аутентификации

```http
GET /sl/:token
GET /sl/:token/items/:itemId/photo
POST /sl/:token/items/:itemId/toggle
```

Без префикса `/api/v1` (шаблон `sl/(.*)`). Страница — HTML, отрисованный на сервере (`Cache-Control: no-store`), с названием списка, его текущими позициями и, если заданы, их ценами и итогом в валюте аккаунта — без предела расходов и имён участников; ограничение 20 запросов/мин с IP. Позиция показывает ссылку на магазин и, через `GET /sl/:token/items/:itemId/photo` (200/мин), фото. `toggle` (30/мин) переключает отметку одной позиции — id позиции проверяется в рамках списка этого токена — и перенаправляет `303` обратно на страницу (Post/Redirect/Get). Неизвестный, отозванный, заархивированный или удалённый список, а также список из заархивированного аккаунта, отдаёт одинаковую страницу «не найдено».

---

## Разделение чека

Позволяет плательщику общего счёта разделить его между людьми, у которых нет приложения. Каждый участник получает публичную неаутентифицированную ссылку (`https://ai-budget.pl/s/<token>` — как только на VPS появится nginx-блок для гостевых ссылок, см. `docs/ops/receipt-split-rollout.md`; до этого — `https://api.ai-budget.pl/s/<token>`), показывающую только его собственную долю и платёжную deep-ссылку. Плательщик видит статус каждого участника (`sent` → `opened` → `claimed` → `settled`) и подтверждает получение денег, что закрывает долг тем же путём, что и обычный ручной возврат.

Эндпоинты ниже предназначены для плательщика и требуют JWT + `X-Account-Id` (`JwtAuthGuard + AccountContextGuard`, на уровне класса) плюс `ViewerBlockGuard` + `TripArchivedGuard` на каждом маршруте, **включая чтение** — наблюдатель (viewer) не может увидеть разделение точно так же, как не может его создать. Гостевые эндпоинты далее — **неаутентифицированные**: без заголовка `Authorization`, без `X-Account-Id`. Для личного (приватного) расхода каждый маршрут плательщика отвечает `400 EXPENSE_PRIVATE`.

### Создать разделение

```http
POST /expenses/:id/receipt-split
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{
  "mode": "items",
  "participants": [
    { "name": "Anna", "itemIds": ["item-uuid-1"] },
    { "name": "Marek", "itemIds": ["item-uuid-2", "item-uuid-3"] }
  ]
}
```

`:id` — серверный PK расхода или локальный `clientId` мобильного клиента. `mode: "items"` назначает позиции чека участникам (любая неназначенная позиция остаётся плательщику; позиция, выбранная несколькими участниками, делится между ними; необязательная карта `itemShareBp` у участника — `{ "<itemId>": 6000 }` = 60%, в базисных пунктах — задаёт явную долю позиции, остаток остаётся плательщику); `mode: "equal"` делит весь счёт поровну между плательщиком и всеми участниками (`itemIds` в этом режиме игнорируется). От 1 до 20 участников, имя каждого — от 1 до 60 символов, обрезается по пробелам. Явные доли одной позиции в сумме не могут превышать 100%, и у каждого участника должна получиться положительная сумма (`400`). **Идемпотентно**: повторный вызов для расхода, у которого уже есть живое разделение, возвращает это существующее разделение вместо создания второго набора токенов/строк. Отклоняется с `400` для полностью зашифрованного (E2EE, tier-2) аккаунта — сервер не может прочитать зашифрованные позиции чека, чтобы отрисовать гостевую страницу.

Записывает одну строку `receipt_split_participants` и один расход `isDebt: true, isSplitReceivable: true` на каждого участника (дебиторская задолженность) рядом с исходным расходом-чеком (реальным оттоком денег) — всё в одной транзакции.

**Ответ** `201 Created` (и тогда, когда возвращается существующее разделение)
```json
{
  "expenseId": "expense-uuid",
  "ownShare": 42.50,
  "currencyCode": "PLN",
  "participants": [
    {
      "id": "participant-uuid",
      "name": "Anna",
      "amount": 28.90,
      "currencyCode": "PLN",
      "status": "sent",
      "url": "https://api.ai-budget.pl/s/3f9a2b7c1e4d5a6b7c8d9e0f1a2b3c4d?lang=en",
      "flags": [],
      "itemIds": ["item-uuid-1"],
      "itemShareBp": {}
    }
  ],
  "groupUrl": "https://api.ai-budget.pl/s/g/9c1e...?lang=en"
}
```

`flags` — открытые претензии участника (см. **Гость отмечает позицию** ниже); `itemIds`/`itemShareBp` видны только плательщику и никогда не показываются на гостевой странице. `groupUrl` — единая QR-ссылка, отсканировав которую, каждый участник выбирает своё имя (`null` для разделений, созданных до появления этого поля).

### Получить разделение

```http
GET /expenses/:id/receipt-split
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Возвращает текущее состояние живого разделения — та же форма ответа, что и у создания. Каждое значение `amount`/`ownShare` — ровно то, что было вычислено в момент создания; клиент никогда не пересчитывает его заново.

**Отвечает `404`, если у расхода нет разделения** — это нормальное состояние любого нераскрытого («неразделённого») чека, а не ошибка.

### Подтвердить оплату участником

```http
PATCH /expenses/:id/receipt-split/:participantId/confirm
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Собственный шаг верификации плательщика, имеющий смысл после того, как гость отметил свою долю как `claimed`. Проходит по тому же пути, что и обычный ручной возврат долга (`DebtsService.recordRepayment`), под защитой атомарного захвата `settledAt IS NULL`, поэтому двойное нажатие или повтор запроса клиентом никогда не создаст два возврата. `400`, если разделение отменено, этот участник уже рассчитан, либо у участника нет связанной строки долга.

**Ответ** `200 OK`
```json
{
  "id": "participant-uuid",
  "name": "Anna",
  "amount": 28.90,
  "currencyCode": "PLN",
  "status": "settled",
  "url": "https://api.ai-budget.pl/s/3f9a2b7c1e4d5a6b7c8d9e0f1a2b3c4d?lang=en",
  "flags": [],
  "itemIds": ["item-uuid-1"],
  "itemShareBp": {}
}
```

### Отменить разделение

```http
DELETE /expenses/:id/receipt-split
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Мягко удаляет связанный расход-дебиторку каждого участника и немедленно делает недействительными все гостевые ссылки этого разделения. В отличие от разделения, которое просто пережило свой 30-дневный `expiresAt` с всё ещё непогашенными долгами, отменённое разделение полностью неактивно: последующий `POST .../receipt-split` для того же расхода начинает совершенно новое разделение, а не возвращает мёртвое.

**Ответ** `200 OK`
```json
{ "success": true }
```

### Недавние участники

```http
GET /expenses/receipt-split/recent-participants?limit=8
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Уникальные имена, с которыми этот аккаунт уже делил счета, от недавних к старым (чипы-подсказки). `limit` по умолчанию 8, максимум 20. **Ответ** — `{ "names": ["Anna", "Marek"] }`.

### Закрыть претензию

```http
PATCH /expenses/:id/receipt-split/flags/:flagId/resolve
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

Отмечает одну из открытых претензий гостя (см. **Гость отмечает позицию**) как разобранную. Возвращает `{ "success": true }`; `404`, если претензии нет или она уже закрыта.

### Переназначить позицию

```http
PATCH /expenses/:id/receipt-split/items/:itemId/reassign
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "participantIds": ["participant-uuid-1", "participant-uuid-2"] }
```

Переназначает претендентов ОДНОЙ позиции среди **существующих** участников разделения (никогда не добавляет и не удаляет людей и не трогает другие позиции; до 20 id, пустой список оставляет позицию плательщику) и автоматически закрывает все открытые претензии по этой позиции. `400`, как только кто-то из участников отметил или подтвердил оплату — тогда разделение нужно отменить и создать заново. Также `400` для разделения в режиме `equal` и если у участника ничего не осталось бы. Возвращает обновлённое состояние разделения.

### Гостевая страница — без аутентификации

```http
GET /s/:token
```

Без заголовка `Authorization`, без `X-Account-Id` — этот маршрут полностью исключён из префикса `/api/v1` (см. `global-prefix-exclusions.ts`). Отрисовывает серверную HTML-страницу (`Content-Type: text/html; charset=utf-8`, `Cache-Control: no-store`), показывающую только имя и сумму этого конкретного участника, назначенные позиции (если есть), имя плательщика и **по одному блоку оплаты на каждый способ**, который есть у плательщика — резолвится заново при каждом запросе (никогда не кэшируется с момента создания ссылки, поэтому настройка или изменение способов оплаты уже после отправки ссылки всё равно обновляет её): сначала список `paymentMethods` плательщика (см. **Заменить способы оплаты** выше), и только если он пуст — устаревшая одиночная пара `paymentMethod`/`paymentHandle`, и только если не задана и она — его платёжные данные уровня `AccountMember` в trip wallet для того аккаунта, к которому относится чек. Каждый разрешённый способ отрисовывается как кнопка оплаты (`revolut`, `paypal`) либо как блок инструкций с реквизитом плательщика (`blik`, `cash`, `other`); если ни один способ не разрешился — выводится обычная строка «нет платёжной информации». Неизвестный, истёкший и отменённый токен отдают **идентичную** страницу «ссылка не найдена или истекла» — тот же код статуса, то же тело, та же длина — так что ни гость, ни атакующий, перебирающий токены, не может отличить «никогда не существовало» от «раньше существовало». Первый просмотр отмечает у участника `openedAt`. Язык страницы определяется по `?lang=` (устанавливается сервером в `user.language` самого плательщика при построении ссылки), затем по `Accept-Language`, затем по умолчанию на английский — по собственной таблице переводов страницы, независимо от i18n приложения.

**Ограничение частоты**: 20 запросов / 60 с (по IP, трекер по умолчанию `ThrottlerGuard`).

**Ответ** `200 OK` — HTML (гостевая страница либо страница «не найдено», если токен не разрешился).

### Гость отмечает оплату — без аутентификации

```http
POST /s/:token/paid
```

Также исключён из `/api/v1`. Единственное действие записи со стороны гостя: переводит его участника в статус `claimed` (идемпотентно — повторный вызов ничего не делает и никогда не отправляет уведомление дважды) и отправляет push `split_payment_claimed` плательщику, после чего повторно отрисовывает ту же гостевую страницу с новым статусом.

**Ограничение частоты**: 10 запросов / 60 с (по IP).

**Ответ** `201 Created` — HTML (та же гостевая страница).

### Гость смотрит скан чека — без аутентификации

```http
GET /s/:token/receipt
```

Изображение или PDF чека плательщика, чтобы гость мог сверить свои позиции с бумагой. Ограничение 20/мин. `Content-Type` определяется по байтам (никогда не по сохранённому MIME-типу; нераспознанные байты не отдаются) и отправляется с `X-Content-Type-Options: nosniff`. Неизвестный, просроченный и отменённый токены — как и валидный токен, у расхода которого нет скана, — все дают `404`.

### Гость отмечает позицию — без аутентификации

```http
POST /s/:token/flag
Content-Type: application/x-www-form-urlencoded

itemId=<item-uuid>&note=I+did+not+have+this
```

Ограничение 10/мин. Сообщает, что одна позиция (или, без `itemId`, вся доля) указана неверно; `note` — до 500 символов. `itemId` ограничивается собственными позициями гостя — любое другое значение превращается в претензию ко всей доле. Не больше одной открытой претензии на участника и позицию (повтор обновляет заметку и не уведомляет повторно). Не зависит от оплаты. Заново отрисовывает гостевую страницу (`201`).

### Групповая QR-ссылка — без аутентификации

```http
GET /s/g/:groupToken
GET /s/g/:groupToken/:seq
```

Ограничение 20/мин, HTML, `no-store`. Общий QR-код разделения открывает страницу выбора имени; выбор имени ведёт на шаг «Это вы?» (`:seq` — порядковый индекс, имеющий смысл только вместе с секретным `groupToken`), а оттуда — на собственную гостевую страницу участника. Для неизвестных, просроченных и отменённых токенов — одинаковая страница «не найдено».

**DTO** (`packages/shared-types/src/dto/receipt-split.ts`): `SplitParticipantInput`, `CreateSplitDto`, `SplitParticipantStatus`, `SplitParticipantFlag`, `SplitParticipantState`, `SplitStateResponse`, `ReassignSplitItemInput`, `RecentSplitParticipantsResponse`. Страницы фичи: `docs/wiki/features/receipt-split.md`, `docs/wiki/features/receipt-split-item-shares.md`.

---

## Долги

JWT + контекст аккаунта. Отдельные долги — это обычные расходы/доходы с `isDebt: true` (дал в долг — расход, взял в долг — доход); возвраты — связанные доходы/расходы.

### Сводка по долгам

```http
GET /debts/summary
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
```

**Ответ** `200 OK` — `DebtSummaryResponse` (`packages/shared-types/src/dto/debt.ts`): `{ "lent": DebtSummary[], "borrowed": DebtSummary[], "totals": { "totalLent", "totalBorrowed", "totalLentRemaining", "totalBorrowedRemaining", "currencyCode" } }`. Итоги — в валюте отображения пользователя, она указана в `currencyCode`. Долг без известного курса не входит в итог, и тогда `totals.fxApproximate` равен `true`; в списках у каждого долга своя валюта.

### Напоминания о долгах

```http
GET /debts/follow-ups
PUT /debts/:debtId/follow-up
Authorization: Bearer <token>
X-Account-Id: <account-uuid>
Content-Type: application/json

{ "snoozedUntil": "2027-01-15", "muted": false }
```

Настройки напоминаний по отдельным долгам. `GET` возвращает `DebtFollowUp[]` — `{ debtId, clientId, snoozedUntil: "YYYY-MM-DD" | null, muted }`, только для долгов, у которых настройки сохранены. `PUT` закрыт для viewer; оба поля необязательны, `snoozedUntil` — позже сегодняшнего дня и не дальше 365 дней (`400`), `null` очищает его. `:debtId` — серверный PK или `clientId` расхода или дохода, который является долгом; иначе `404`. См. `docs/wiki/features/debt-reminders.md`.

---

## Кредиты

Банковские кредиты аккаунта: условия, изменения ставки и досрочные платежи. График считает устройство; сервер хранит условия и находит записанные платежи. См. `docs/wiki/features/bank-loans.md`.

JWT + контекст аккаунта; запись закрыта для viewer.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/loans` | Кредиты аккаунта, сначала новые. У каждого есть `payments`: записанные расходы (не больше 700) начиная с `startDate`, в валюте кредита, у которых продавец или описание содержит `matchText`; запланированные расходы, долги и привязанные досрочные платежи не входят |
| `POST` | `/loans` | Создать (тело ниже). `201` |
| `PATCH` | `/loans/:id` | Те же поля, все необязательны. Список заменяет сохранённый; `null` очищает `matchText` или остаток |
| `DELETE` | `/loans/:id` | Удалить окончательно. `204` |
| `GET` | `/loans/:id/overpayment-candidates?date=2027-01-10&amount=5000` | До 5 записанных расходов, похожих на досрочный платёж, `{ id, date, amount, title }`: та же сумма и валюта, в пределах 7 дней, ещё не привязанные. Приватный расход другого участника не показывается |

```http
POST /loans
Content-Type: application/json

{
  "name": "Mortgage",
  "principal": 400000,
  "currencyCode": "PLN",
  "annualRate": 7.2,
  "termMonths": 300,
  "startDate": "2024-05-01",
  "paymentDay": 10,
  "rateType": "variable",
  "rateChanges": [{ "date": "2025-05-10", "annualRate": 6.4, "keep": "term" }],
  "overpayments": [{ "date": "2026-02-10", "amount": 5000, "keep": "term" }],
  "matchText": "Bank mortgage"
}
```

Обязательные поля: `name` (до 200 символов), `principal` (от 0.01 до 999 999 999 999), `currencyCode`, `annualRate` (0–100), `termMonths` (1–600), `startDate`, `paymentDay` (1–31). Необязательные: `rateType` — `fixed` (по умолчанию) или `variable`; `rateChanges` (до 100, по одному на дату); `overpayments` (до 100, в каждом можно указать `expenseId`); `matchText` (до 100 символов); `balanceOverride` и `balanceAsOf` — только вместе. `keep` — что остаётся прежним после изменения: срок (`term`) или платёж (`instalment`). Изменение ставки или досрочный платёж раньше `startDate` дают `400`.

---

## Запросы на покупку

Групповое согласование покупок в общих аккаунтах. JWT + контекст аккаунта. Голосовать могут и viewer, поэтому `vote` намеренно **не** закрыт для viewer. Подробности: `docs/wiki/features/purchase-requests.md`.

```http
GET /purchase-requests?status=PENDING
GET /purchase-requests/pending-count
GET /purchase-requests/:id
```

`status`: `PENDING`, `APPROVED`, `REJECTED`, `PURCHASED`, `EXPIRED` (выставляется при первом чтении или голосовании после `expiresAt`). `pending-count` отвечает просто числом.

```http
POST /purchase-requests
Content-Type: application/json

{ "title": "Новая коляска", "amount": 1200, "currency": "PLN", "description": "...", "categoryId": "uuid", "merchant": "...", "imageUrl": "https://...", "expiresAt": "2026-10-10T00:00:00Z" }
```
Закрыто для viewer. Правило согласования аккаунта копируется в запрос при создании. До 200 символов в `title` и `merchant`, до 1000 в `description`.

```http
POST /purchase-requests/:id/vote
Content-Type: application/json

{ "vote": "APPROVE", "comment": "Берём" }
```
`vote`: `APPROVE`, `REJECT`, `ABSTAIN`; `comment` до 500 символов. Голосовать можно только по запросу в статусе `PENDING` (`400`).

```http
PATCH /purchase-requests/:id
POST /purchase-requests/:id/convert
POST /purchase-requests/:id/mark-purchased
DELETE /purchase-requests/:id
PATCH /purchase-requests/settings/approval-rule
```

`PATCH /:id` (title, amount, currency, description, merchant, imageUrl), `convert` и `mark-purchased` закрыты для viewer. `PATCH /:id` работает с запросом в статусе `PENDING`, менять его может автор или владелец аккаунта. `convert` требует запрос в статусе `APPROVED`, который ещё не превращали в расход; создаёт запланированный расход (он никогда не считается тратой) и возвращает `{ expenseId }`. `mark-purchased` требует уже превращённый запрос и делает запланированный расход настоящим. `DELETE` переводит запрос `PENDING` в `REJECTED`, а в любом другом статусе удаляет его; это может только автор или владелец аккаунта (иначе `403`). `approval-rule` доступен только владельцу аккаунта (иначе `403`) и принимает `{ "rule": "MAJORITY" | "UNANIMOUS" | "OWNER_ONLY" }`.

---

## Семейная лента

Лента активности и реакции в общих аккаунтах. JWT + контекст аккаунта. См. `docs/wiki/features/family-feed.md`.

```http
GET /family-feed?limit=100
```
`limit` ограничивается диапазоном 1–100. **Ответ** — `FeedGroup[]` (`packages/shared-types/src/entities/family-feed.ts`): активность по расходам/доходам, сгруппированная по участнику и дню, плюс события запросов на покупку, с реакциями. `include=ownership` добавляет события о смене владельца аккаунта. В личных аккаунтах ничего не записывается. События старше `familyFeedRetentionDays` (по умолчанию 5 дней) удаляет ночной крон (03:00).

```http
POST /family-feed/:eventId/react
Content-Type: application/json

{ "emoji": "👍" }
```
`emoji` — один из 👍 ❤️ 😮 😂 🔥 😬 (`ALLOWED_EMOJIS`). `DELETE /family-feed/:eventId/react` удаляет реакцию пользователя (`204`).

---

## Шифрование

Управление ключами сквозного шифрования. Все маршруты защищены JWT и не используют `X-Account-Id`: сервис проверяет, что вызывающий состоит в аккаунте из пути, а `enable` и `rotate-key` доступны только его владельцу; для `grant-key` нужен свой ключ, и не владелец может передать его только владельцу (иначе `403`). Полный протокол и тела запросов: [ENCRYPTION.md](ENCRYPTION.md).

| Метод | Путь | Назначение |
|-------|------|------------|
| `POST` | `/encryption/setup` | Создать профиль шифрования; `409`, если он уже настроен |
| `GET` | `/encryption/profile` | Получить профиль (вход с нового устройства) |
| `DELETE` | `/encryption/profile` | Сбросить профиль и удалить ключи аккаунтов пользователя |
| `POST` | `/encryption/account/:accountId/enable` | Включить E2EE для аккаунта (владелец); `409`, если действующий ключ уже есть |
| `GET` | `/encryption/account/:accountId/key` | Обёрнутый ключ аккаунта для пользователя |
| `GET` | `/encryption/account/:accountId/status` | Уровень, версия ключа, нужна ли ротация |
| `POST` | `/encryption/account/:accountId/grant-key` | Выдать ключ участнику, у которого его нет (у кого ключ есть) |
| `GET` | `/encryption/account/:accountId/pending-grants` | Участники, ожидающие ключа; не владелец видит только владельцев |
| `POST` | `/encryption/account/:accountId/rotate-key` | Ротация ключа аккаунта (владелец) |
| `GET` | `/encryption/members/:accountId/public-keys` | Публичные ключи X25519 участников |
| `POST` | `/encryption/recovery/setup` | Сохранить хэш ключа восстановления и обёрнутый мастер-ключ |
| `POST` | `/encryption/recovery/recover` | Восстановить доступ ключом восстановления (лимит в Redis: 5 попыток за 15 мин на пользователя) |
| `POST` | `/encryption/recovery/complete` | Сохранить вместе профиль с новой парольной фразой, ключ восстановления и заново обёрнутые ключи аккаунтов |

---

## Телеметрия

Собственные события использования продукта и отчёты о сбоях из веб-версии и мобильных приложений. См. `docs/wiki/features/web-telemetry.md`.

```http
POST /telemetry/events
Authorization: Bearer <token>
Content-Type: application/json

{
  "platform": "web",
  "sessionId": "random-session-id",
  "events": [
    { "name": "screen_view", "screen": "/(tabs)/expenses", "ts": 1790000000000 },
    { "name": "action", "screen": "/expense/new", "props": { "flow": "expense_manual", "status": "completed" } }
  ]
}
```

JWT, ограничение 30 запросов/мин. `platform`: `web`, `android`, `ios` (всё остальное сохраняется как `unknown`). `name`: `session_start`, `screen_view`, `action`; `screen` — **шаблон** маршрута, а не подставленный путь. Известные `props` — `flow`, `status` (`started`, `completed`, `failed`, `abandoned`), `formFactor`, `display`, `reason` и `ms`; остальные отбрасываются. `ts` не используется: время ставит сервер. События хранятся 90 дней. Валидацию проходит не более 200 событий в запросе, сохраняется не более 40 за пакет. **Ответ** `204 No Content` независимо от того, сколько событий прошло проверку — клиент никогда не повторяет запрос.

```http
POST /telemetry/client-errors
Authorization: Bearer <token>
Content-Type: application/json

{ "platform": "android", "appVersion": "1.25.0", "message": "Cannot read property 'id' of undefined", "fatal": true, "stack": "...", "route": "/expense/new", "locale": "pl" }
```

Сбой или необработанная ошибка в приложении. JWT, ограничение 10 запросов/мин. Обязательные поля: `platform`, `appVersion` (до 64 символов), `message` (до 2000), `fatal`; необязательные: `stack` и `componentStack` (до 16000 каждое), `route`, `locale`. Токены и адреса e-mail маскируются до сохранения; в служебный канал уходит одно сообщение на каждую отдельную ошибку за 24 часа; строки хранятся 90 дней. **Ответ** `204 No Content`. См. `docs/wiki/features/client-error-reporting.md`.

---

## Версии приложения

### Проверка обновлений

```http
GET /app-versions/check?platform=android&version=1.25.0
```

Публичный (вызывается до входа). **Ответ** — `{ "latestVersion", "minSupportedVersion", "isUpdateAvailable", "isUpdateRequired", "releaseNotes": { "en": "..." } | null, "storeUrl" }`. Последней для платформы считается запись с самой поздней датой публикации.

CRUD для администратора — в `/admin/app-versions` (см. [Администрирование](#администрирование)).

---

## Health

```http
GET /health
GET /health/ai
GET /health/telegram-bot
```

Публичные. `/health` выполняет `SELECT 1` и возвращает `{ "status": "ok", "db": "ok", "uptimeSeconds", "timestamp" }` либо `503` со `status: "degraded"`; его опрашивают Docker `HEALTHCHECK`, шаг проверки деплоя и `uptime-check.yml`. Таблиц приложения он не касается, поэтому отсутствующая миграция здесь не видна. `/health/ai` проверяет ключ OpenAI — `{ "status": "ok", "openai": "ok", "timestamp" }`, `503`, если ключ не задан или вызов провайдера не удался. `/health/telegram-bot` показывает связь бота-ассистента с Telegram — `{ "status": "ok" | "down" | "unconfigured", "downSeconds", "timestamp" }`, `503` при любом статусе, кроме `ok`.

---

## Поддержка (написать разработчику)

Одна переписка на пользователя, перевод в обе стороны. См. `docs/wiki/features/contact-developer.md`.

Пользовательские маршруты: только JWT (заголовок `X-Account-Id` не нужен).

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/support/thread` | Переписка вызывающего: `{ id, autoTranslate, userUnreadCount, messages, hasMore }`; параметры `before`, `limit` (1-100, по умолчанию 50) листают назад |
| `POST` | `/support/messages` | Отправить сообщение: `{ "body": "...", "context": { "appVersion", "platform", "locale", ... } }`. `body` до 4000 символов; `context` допускает только `appVersion`, `buildSha`, `platform` (`android`/`ios`/`web`), `osVersion`, `locale`, `tier`, `accountType`, `fromRoute` (лишние ключи дают 400). `appVersion`, `platform` и `locale` обязательны. Лимит 10 сообщений за 24 ч (`429`) |
| `POST` | `/support/thread/read` | Отметить ответы разработчика прочитанными. `204` |
| `PATCH` | `/support/thread` | `{ "autoTranslate": true \| false }` |

Админские маршруты (JWT + `AdminGuard`):

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/admin/support/unread-count` | Число переписок с непрочитанными сообщениями пользователей |
| `GET` | `/admin/support/threads` | Список; параметр `filter` = `open` (по умолчанию), `closed` или `muted` |
| `GET` | `/admin/support/threads/:id` | Переписка с сообщениями |
| `POST` | `/admin/support/threads/:id/reply` | `{ "body": "..." }` - переводит, сохраняет и отправляет пуш пользователю. `409 user_inactive` для деактивированного пользователя |
| `PATCH` | `/admin/support/threads/:id` | `{ "status": "open" \| "closed", "muted": boolean }` |
| `POST` | `/admin/support/messages/:id/translate` | Перевести одно сообщение по запросу |

Вебхук (вне `/api/v1`): `POST /support-telegram/webhook` - обновления Telegram для отдельного бота
поддержки, аутентификация заголовком `X-Telegram-Bot-Api-Secret-Token` (`SUPPORT_TELEGRAM_WEBHOOK_SECRET`).
Ответ маршрутизируется только по `reply_to_message`. Рунбук: `docs/ops/support-bot.md`.

**Письма о непрочитанных ответах.** Непрочитанный ответ разработчика отправляется письмом один раз на пачку непрочитанного: сразу, если у пользователя нет push-токена, иначе почасовым кроном через 12 часов. В каждом письме есть ссылка отписки, действующая только на письма поддержки:

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` / `POST` | `/mail/unsubscribe/support` | Публичный. HMAC-токен от `unsubscribe:support:<userId>`; выставляет только `SupportThread.emailEnabled = false`. Ответ одинаков для верного и неверного токена |

---

## Публичный API и OAuth

Версионируемый REST API (`/public/v1`), через который сторонние приложения работают от имени пользователя, и наш собственный сервер авторизации OAuth 2.0 перед ним. См. `docs/wiki/features/public-api.md`; ранбук включения и отката — `docs/ops/public-api.md`.

Всё скрыто за `PUBLIC_API_ENABLED` (любое значение, кроме `true`, означает «выключено»): пока флаг выключен, все маршруты этого раздела, кроме `/admin/oauth-clients`, отвечают `404`. `/public/*`, `/oauth/token` и `/oauth/revoke` обслуживаются **без** префикса `/api/v1` и с `Access-Control-Allow-Origin: *` (без credentials). Интерактивный справочник (Swagger UI на английском, польском и русском) строится только из `PublicApiModule` и `OAuthPublicModule`:

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/public/docs` | `302` на `/public/docs/{en,pl,ru}` по `Accept-Language` (иначе `en`) |
| `GET` | `/public/docs/{en,pl,ru}` | Swagger UI; сам документ — `/public/docs/<lang>/openapi.json` (и `openapi.yaml`). Регистрируется при старте и только при включённом флаге |
| `GET` | `/public/docs/oauth2-redirect.html` | Страница, на которую возвращается окно «Authorize» в Swagger UI, — один redirect URI на все три языка |

### Поток авторизации

PKCE S256 обязателен для любого клиента, конфиденциального или публичного. Scopes: `expenses:read`, `expenses:write`, `receipts:read`, `categories:read`, `incomes:read`, `incomes:write`, `budgets:read`, `budgets:write`, `analytics:read`, `debts:read`, `shopping:read`, `shopping:write`, `goals:read`.

1. Приложение отправляет пользователя на страницу согласия `https://app.ai-budget.pl/authorize?response_type=code&client_id&redirect_uri&scope&state&code_challenge&code_challenge_method=S256` (необязательный `resource` — см. [MCP-коннектор](#mcp-коннектор)).
2. Страница обращается к бэкенду согласия (ниже) с JWT пользователя. «Разрешить» возвращает redirect URL с одноразовым `code` (Redis, 10 мин); «Отклонить» — `redirect_uri?error=access_denied&state=…`.
3. Приложение обменивает код в `POST /oauth/token`.

Бэкенд страницы согласия — под `/api/v1`, JWT самого пользователя, без `X-Account-Id`:

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/oauth/authorize/preview` | Query — параметры OAuth-запроса (`client_id`, `redirect_uri`, `scope`, `code_challenge`, `code_challenge_method`, `response_type`, `state`, `resource`). Возвращает приложение (название, логотип, сайт, отметку о проверке, имя разработчика), понятные описания scopes и аккаунты пользователя с причиной недоступности для каждого (viewer, шифрование уровня ≥ 2), флагом `readOnly` (шифрование уровня 1) и флагом `connected`. Для ассистента, который зарегистрировался сам (`registeredByAssistant`), возвращает ещё `redirectHost`, `writeOptional` (он запросил scopes на запись, и страница предлагает выбор) и `writeConnected` (у текущего подключения они уже есть). Неизвестный клиент или незарегистрированный `redirect_uri` — это ошибка, а не редирект |
| `POST` | `/oauth/authorize/approve` | Те же поля OAuth плюс `decision` (`allow`/`deny`) и `account_ids` (≤ 50; принимается и одиночный `account_id`). `allow_write` (boolean) важен для клиента, который зарегистрировался сам: без `true` он не получает scopes на запись. Создаёт или обновляет единственный активный грант на пару «клиент × пользователь» (повторное согласие заменяет набор аккаунтов) и возвращает `{ redirectTo }`. Лимит 20 в минуту |

### Эндпоинт токенов

```http
POST /oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code&code=aba_ac_...&redirect_uri=https://app.example.com/cb&code_verifier=...&client_id=aba_ci_...
```

Публичный по замыслу (без JWT). Аутентификация клиента — HTTP Basic или `client_id`/`client_secret` в теле; публичный клиент передаёт только `client_id` (защищает его один PKCE). Принимаются и form-urlencoded, и JSON. `grant_type` — `authorization_code` или `refresh_token` (необязательный `resource`; необязательный `scope` обязан быть подмножеством выданных, но новый токен сохраняет их все).

**Ответ** `200 OK` (`Cache-Control: no-store`)
```json
{
  "access_token": "aba_at_...",
  "token_type": "Bearer",
  "expires_in": 3600,
  "refresh_token": "aba_rt_...",
  "scope": "expenses:read categories:read",
  "account_ids": ["uuid"],
  "account_id": "uuid"
}
```

Access-токен живёт 1 ч, refresh-токен — 90 дней; `account_id` есть в ответе, только если в подключении ровно один аккаунт. Refresh **ротирует** оба токена; повторное использование уже ротированного refresh-токена отзывает весь грант. Ошибки — в формате RFC 6749 `{ "error", "error_description" }` (`invalid_grant`, `invalid_client`, `unsupported_grant_type`, `invalid_scope`, `invalid_target`, `slow_down` — `429` с `Retry-After: 60`, `temporarily_unavailable` — `503` и т. д.). Лимит 30 в минуту на клиента; у публичного клиента считаются только запросы с его собственным действующим кодом или refresh-токеном.

`POST /oauth/revoke` — RFC 7009, та же аутентификация клиента, в теле `token` (`token_type_hint` принимается и игнорируется). Отзывает весь грант; `200`.

### Ресурсный API

Bearer-токен (`Authorization: Bearer aba_at_...`), никогда не JWT. Подключение может охватывать несколько аккаунтов, поэтому каждый запрос называет нужный в `X-Account-Id`: при одном выданном аккаунте заголовок необязателен, иначе его отсутствие даёт `400 account_required`, а аккаунт вне гранта — `403 account_not_granted`. В ответах есть `X-RateLimit-Limit` / `X-RateLimit-Remaining`; по умолчанию 120 в минуту на грант и 1 200 в минуту на клиента (для отдельных приложений настраивается), превышение — `429 rate_limited` с `Retry-After`.

| Метод | Путь | Scope | Назначение |
|-------|------|-------|------------|
| `GET` | `/public/v1/accounts` | только токен | Все выданные аккаунты: `{ data: [{ id, name, type, base_currency, access, active, reason }] }` (`access` — `read`/`read_write`; `reason` — `role`/`encrypted`/`archived`/null). Единственный маршрут уровня подключения — без `X-Account-Id` |
| `GET` | `/public/v1/account` | только токен | Адресуемый аккаунт: `{ id, name, type, base_currency, role, encryption (none/text/full), read_only, user: { id, name, base_currency } }`. Без e-mail |
| `GET` | `/public/v1/categories` | `categories:read` | Категории аккаунта; `type` — `expense` (по умолчанию) или `income` |
| `GET` | `/public/v1/expenses` | `expenses:read` | Список: `date_from`, `date_to`, `category_id`, `merchant`, `project_id`, `search`, `limit` (1–200, по умолчанию 50), `cursor` → `{ data, next_cursor, has_more }` |
| `GET` | `/public/v1/expenses/changes` | `expenses:read` | Инкрементальная лента с `cursor` (`limit` 1–200, по умолчанию 200): `{ changes: [{ type: "upsert", expense } \| { type: "delete", id, deleted_at }], next_cursor, has_more }` |
| `GET` | `/public/v1/expenses/:id` | `expenses:read` | Один расход с позициями чека |
| `GET` | `/public/v1/expenses/:id/receipt` | `receipts:read` | Исходный файл чека (тип определяется по байтам, `Cache-Control: private, no-store`); для любого зашифрованного аккаунта — `403 account_encrypted` |
| `POST` | `/public/v1/expenses` | `expenses:write` | Создать. Заголовок `Idempotency-Key` обязателен; `201` или `200` с записью, которую это приложение уже создало с тем же ключом |
| `PATCH` | `/public/v1/expenses/:id` | `expenses:write` | Частичное обновление (поля, допускающие null, очищаются через `null`) |
| `DELETE` | `/public/v1/expenses/:id` | `expenses:write` | Мягкое удаление, `204` |
| `GET` | `/public/v1/incomes` | `incomes:read` | Список: `date_from`, `date_to`, `category_id`, `project_id`, `search`, `limit`, `cursor` |
| `GET` | `/public/v1/incomes/changes` | `incomes:read` | Инкрементальная лента той же формы, что у расходов (`income` вместо `expense`) |
| `GET` | `/public/v1/incomes/:id` | `incomes:read` | Один доход |
| `POST` | `/public/v1/incomes` | `incomes:write` | Создать. `Idempotency-Key` — как у расходов |
| `PATCH` | `/public/v1/incomes/:id` | `incomes:write` | Частичное обновление. Доход, связанный с переводом (`is_transfer`), только для чтения (`422`) |
| `DELETE` | `/public/v1/incomes/:id` | `incomes:write` | Мягкое удаление, `204`; `422` для дохода, связанного с переводом |
| `GET` | `/public/v1/budgets` | `budgets:read` | Бюджеты с распределением по категориям и `progress` текущего периода (`period_start`, `period_end`, `limit`, `spent`, `remaining`, `percent_used`, `projected_total`) |
| `GET` | `/public/v1/budgets/:id` | `budgets:read` | Один бюджет |
| `POST` | `/public/v1/budgets` | `budgets:write` | Создать. `Idempotency-Key` — как у расходов. `period` ∈ `daily`/`weekly`/`monthly`/`yearly`/`custom`; `allocations` ≤ 100; повтор категории — `422` |
| `PATCH` | `/public/v1/budgets/:id` | `budgets:write` | Частичное обновление; `allocations` заменяют прежний набор |
| `DELETE` | `/public/v1/budgets/:id` | `budgets:write` | Удалить, `204` |
| `GET` | `/public/v1/analytics/summary` | `analytics:read` | `from`, `to` (≤ 366 дней), `currency` → `total_income`, `total_expenses`, `net`, `transaction_count` |
| `GET` | `/public/v1/analytics/by-category` | `analytics:read` | Тот же диапазон, `type` — `expense` (по умолчанию) / `income` → `data: [{ category_id, category_name, amount, share }]` |
| `GET` | `/public/v1/analytics/monthly` | `analytics:read` | Не больше 24 календарных месяцев → `data: [{ month, income, expenses, net }]`, каждый месяц присутствует |
| `GET` | `/public/v1/receipt-items` | `expenses:read` | Строки чеков по товару: `search` (обязателен, 2–100 символов, до 8 вариантов через `\|`), `date_from`, `date_to`, `limit` (1–200, по умолчанию 50), `cursor` → `{ data, next_cursor, has_more, totals, totals_truncated }`. Итоги считаются не больше чем по 5 000 строк |
| `GET` | `/public/v1/products` | `expenses:read` | Купленные товары, `search` необязателен → `{ data: [{ product, purchase_count, last_bought }], total }`, не больше 200 |
| `GET` | `/public/v1/products/price-history` | `expenses:read` | `product` (обязателен, из списка выше) → `{ product, currency, purchase_count, stores, price_points, price_points_truncated }`, последние 200 точек; `404` для неизвестного товара |
| `GET` | `/public/v1/tags` | `expenses:read` | Теги аккаунта, не больше 200 |
| `GET` | `/public/v1/projects` | `expenses:read` | Проекты аккаунта, не больше 200; `include_archived` |
| `GET` | `/public/v1/debts` | `debts:read` | Долги и сколько осталось вернуть: `include_paid` → `{ data, totals, encrypted_fields, total }` |
| `GET` | `/public/v1/savings-goals` | `goals:read` | Цели накоплений; `include_closed` |
| `GET` | `/public/v1/shopping-lists` | `shopping:read` | Списки покупок; `include_archived` |
| `GET` | `/public/v1/shopping-lists/default` | `shopping:read` | Список, в который попадают позиции, если список не назван |
| `GET` | `/public/v1/shopping-lists/:id` | `shopping:read` | Один список с позициями: не больше 200, `items_total`, `items_truncated` |
| `POST` | `/public/v1/shopping-lists` | `shopping:write` | Создать пустой список: `{ "name" }` (1–60 символов); `Idempotency-Key` необязателен → `200` со списком |
| `POST` | `/public/v1/shopping-lists/items` | `shopping:write` | Добавить 1–50 позиций: `{ "list_id"?, "items": [{ "label", "quantity"?, "unit_price"?, "note"?, "link"?, "photo_url"? }] }`; `Idempotency-Key` необязателен. Без `list_id` берётся первый активный список, а если его нет — создаётся → `200` со списком |
| `PATCH` | `/public/v1/shopping-list-items/:id` | `shopping:write` | Изменить `checked`, `label`, `quantity`, `unit_price`, `note`, `link`, `photo_url`; пустое тело — `400` |
| `DELETE` | `/public/v1/shopping-list-items/:id` | `shopping:write` | Убрать позицию, `204` |

Позиция отдаёт `link` и `has_photo`. `photo_url` — прямой публичный адрес `https` файла JPEG, PNG или WebP до 1,5 МБ; сервер скачивает его один раз и хранит копию (только порт 443 и публичные адреса). При добавлении берётся не больше 10 фото за вызов, а позиция, фото которой использовать нельзя, добавляется без него; инструмент MCP перечисляет такие в `photos_failed`. При изменении такой адрес — `400 validation_failed`, и ничего не меняется; `null` убирает фото.

Тело создания расхода (суммы — десятичные **строки**):

```json
{
  "amount": "42.50",
  "currency": "PLN",
  "date": "2026-11-20",
  "time": "18:30",
  "category_id": "uuid",
  "description": "Groceries",
  "merchant": "Biedronka",
  "notes": "",
  "location": { "lat": 52.23, "lng": 21.01, "name": "Warsaw" },
  "tag_ids": ["uuid"],
  "project_id": "uuid",
  "items": [{ "description": "Milk", "quantity": "2", "unit_price": "3.49", "total_price": "6.98" }]
}
```

Обязательны только `amount` и `date`. Ограничения: описание 500 символов, продавец 120, заметки 2 000, название места 200, тегов 50, позиций 500. Суммы аналитики пересчитываются в `currency` (по умолчанию — валюта отображения того, кто выдал доступ); `fx_converted` показывает, что пересчёт был; строка без известного курса не учитывается, и в ответе стоит `fx_approximate: true`.

Что важно знать:
- **Шифрование.** Аккаунты уровня ≥ 2 дают `403 account_encrypted`. Уровень 1 — только чтение (запись и фильтры `merchant`/`search` дают `403 account_encrypted`), а каждое текстовое поле уровня 1 приходит как `null` и перечислено в `encrypted_fields` записи. `receipt-items` и `products` для любого зашифрованного аккаунта дают `403 account_encrypted`.
- **Запись** (`@PublicWrite()`) также запрещена viewer'у (`403 viewer_read_only`) и в архивной поездке (`403 trip_archived`) и идёт через сервисы самого приложения. Записи, созданные приложением, несут `created_by_app` и `source: "api"`.
- **`Idempotency-Key`** действует в пределах приложения и аккаунта; ключ, совпавший с записью другого происхождения, с id другой записи или с удалённой записью, даёт `409 idempotency_key_conflict`.
- **Запланированные расходы не видны**; долги и доли разделённых чеков показываются с флагами `is_debt` / `is_split_receivable`. Зеркальные записи групп не дают менять `amount`, `currency` и `date` (`422`).
- **Лента изменений** листается по `(updated_at, id)` с отставанием 10 секунд по часам БД; удалённая запись или ставшая запланированной приходит как `type: "delete"`.
- **Ошибки** — `{ "error": { "code", "message", "details"? } }` со стабильным `code` (`invalid_token`, `grant_inactive`, `insufficient_scope`, `account_required`, `account_not_granted`, `account_encrypted`, `validation_failed`, `invalid_cursor`, `idempotency_key_conflict`, `rate_limited`, `not_found`, `viewer_read_only`, `trip_archived`, `conflict`, `forbidden`, `unavailable` и др.). Некорректный запрос — `400 validation_failed`; `422` значит, что запрос разобран, но выполнить его нельзя.

### Приложения разработчика и подключённые приложения

Под `/api/v1`, JWT, без `X-Account-Id` (приложения принадлежат пользователю, подключения охватывают несколько аккаунтов).

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/developer/apps` | Собственные приложения вызывающего: `{ apps }` (только зарегистрированные вручную) |
| `POST` | `/developer/apps` | Регистрация: `name` (1–60, без управляющих символов; не может совпадать с «AI Budget»/«AIBudget»/«AI Budżet»/«MiCode» или начинаться с них → `app_name_reserved`), `description` (≤ 500), `homepageUrl` (https, обязателен), `logoUrl`, `privacyPolicyUrl`, `redirectUris` (1–10; https или `http://localhost`/`127.0.0.1`/`[::1]`), `isConfidential` (по умолчанию `true`). Возвращает `{ app, clientSecret? }` — секрет (`aba_cs_…`) показывается один раз. Не больше 10 приложений на пользователя (`app_limit_reached`). Лимит 20 в минуту |
| `PATCH` | `/developer/apps/:id` | Изменение тех же полей (кроме `isConfidential`). Лимит 20 в минуту |
| `POST` | `/developer/apps/:id/rotate-secret` | Новый секрет клиента `{ clientSecret }`; `400` для публичного клиента. Лимит 20 в минуту |
| `DELETE` | `/developer/apps/:id` | Мягкое удаление, `204`: отзывает все гранты приложения (`client_deleted`) и удаляет их токены. Лимит 20 в минуту |
| `GET` | `/connected-apps` | По строке на подключение (грант) с его аккаунтами; совладелец видит только те выданные аккаунты, где он сам owner или editor |
| `DELETE` | `/connected-apps/:grantId` | Отключить, `204`. Выдавший доступ отзывает грант целиком; совладелец убирает только свои аккаунты |
| `DELETE` | `/connected-apps/:grantId/accounts/:accountId` | Убрать из подключения один аккаунт, `204`; опустевший грант отзывается |

Админка («API apps», JWT + `AdminGuard`; флаг на неё не действует):

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/admin/oauth-clients` | Список по страницам, новые сверху: `source` (`manual`/`mcp_dcr`), `page`, `limit` (по умолчанию 50, максимум 200) → `{ items, total, page, limit, totalPages }`; в каждом элементе — владелец, число активных грантов, запросов за последнюю минуту, статус, отметка о проверке, переопределённые лимиты |
| `PATCH` | `/admin/oauth-clients/:id` | `status` (`active`/`blocked`; для блокировки нужен `blockedReason` ≤ 300), `isVerified`, `rateLimitPerGrant` / `rateLimitPerClient` (1–100 000 или `null`). Пишется в аудит как `oauth_client.update`. Блокировка останавливает все токены на следующем же запросе, не отзывая гранты |

---

## MCP-коннектор

Эндпоинт [Model Context Protocol](https://modelcontextprotocol.io): читает данные, а если пользователь разрешил изменения на странице согласия — ещё добавляет и меняет записи. Пользователь добавляет `https://api.ai-budget.pl/mcp` как собственный коннектор в Claude, ChatGPT и других ассистентах. Работает через тот же сервер OAuth, что и [публичный API](#публичный-api-и-oauth). См. `docs/wiki/features/mcp-connector.md`; ранбук — `docs/ops/mcp.md`.

Все маршруты ниже отвечают `404`, если **оба** флага `PUBLIC_API_ENABLED` и `MCP_ENABLED` не равны в точности `true`; они обслуживаются без префикса `/api/v1`, с публичным CORS и не входят в опубликованный документ OpenAPI.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/.well-known/oauth-authorization-server` | Метаданные RFC 8414: `issuer` (`OAUTH_ISSUER`), `authorization_endpoint` (`OAUTH_AUTHORIZE_URL`, страница согласия), эндпоинты токенов, отзыва и регистрации, scopes, доступные самостоятельно зарегистрированному клиенту (см. ниже), `code` + S256, методы аутентификации `none`/`client_secret_basic`/`client_secret_post` |
| `GET` | `/.well-known/oauth-protected-resource` | Метаданные RFC 9728: `resource` (`MCP_RESOURCE_URL`), `authorization_servers`, `scopes_supported`, `bearer_methods_supported: ["header"]` |
| `GET` | `/.well-known/oauth-protected-resource/mcp` | Тот же документ, вариант с суффиксом пути |
| `POST` | `/oauth/register` | Динамическая регистрация клиента по RFC 7591 (публичный маршрут, без JWT) |
| `POST` | `/mcp` | Сам MCP-эндпоинт (Streamable HTTP, без состояния, ответы в JSON) |
| `GET` / `DELETE` | `/mcp` | `405`, `Allow: POST` — ни SSE-потока, ни сессий нет |

### Динамическая регистрация

```http
POST /oauth/register
Content-Type: application/json

{
  "client_name": "Claude",
  "redirect_uris": ["https://assistant.example.com/oauth/callback"],
  "grant_types": ["authorization_code", "refresh_token"]
}
```

**Ответ** `201 Created` — `{ client_id, client_id_issued_at, client_name, redirect_uris, grant_types, response_types: ["code"], token_endpoint_auth_method, scope }`. У клиента нет владельца (`source = mcp_dcr`). `token_endpoint_auth_method` — `none` (по умолчанию, публичный клиент), `client_secret_basic` или `client_secret_post`; последние два делают клиента конфиденциальным и добавляют в ответ `client_secret` и `client_secret_expires_at: 0`. `client_uri` и `logo_uri` (https) необязательны; `grant_types` по умолчанию оба и обязательно включают `authorization_code`; `scope` необязателен (неизвестные и недоступные scopes отбрасываются, если ничего не осталось — выдаётся весь доступный набор). `client_name` обязателен, не длиннее 80 символов и не может содержать название продукта (с учётом похожих символов; завершающая метка `(…)` не проверяется, если перед ней что-то есть). Redirect URI: от 1 до 5, `https://` или loopback `http://localhost|127.0.0.1|[::1]`, без собственных схем и пробелов. Ошибки — `400 { error: "invalid_client_metadata" | "invalid_redirect_uri", error_description }`. Лимиты: 10 в час на IP клиента (IPv6 — на /64) и 300 в час глобально, `429` с `Retry-After` (сбой Redis — тоже 429); тело ≤ 16 КБ.

### Вызов `/mcp`

Без действующего токена `/mcp` отвечает `401` с `WWW-Authenticate: Bearer resource_metadata="<issuer>/.well-known/oauth-protected-resource/mcp"` (и `error="invalid_token"`, если токен был передан). Токен подходит, только если выдан для `resource=MCP_RESOURCE_URL` (передайте `resource` и при авторизации, и при получении токена); токен без resource годится только для `/public/v1`, и наоборот. Самостоятельно зарегистрированный клиент обязан передавать `resource` и может получить только `expenses:read`, `categories:read`, `incomes:read`, `budgets:read`, `analytics:read`, `debts:read`, `shopping:read`, `goals:read`, `expenses:write`, `incomes:write`, `shopping:write` (они же запрашиваются, если `scope` не указан); `receipts:read` и `budgets:write` дают `invalid_scope`. Scopes на запись выдаются, только если пользователь разрешил изменения на странице согласия.

Инструменты чтения: `list_accounts`, `list_expenses`, `get_expense`, `list_incomes`, `get_income`, `list_categories`, `list_budgets`, `get_budget`, `get_spending_summary` (`from`, `to`, `group_by` = `total`/`category`/`month`), `search_receipt_items`, `list_products`, `get_product_price_history`, `list_tags`, `list_projects`, `get_debt_summary`, `list_shopping_lists`, `get_shopping_list`, `list_savings_goals`.

Инструменты записи: `create_expense`, `update_expense`, `delete_expense`, `create_income`, `update_income`, `delete_income`, `create_shopping_list`, `add_shopping_items`, `update_shopping_item`, `remove_shopping_item`. Инструменты создания и добавления принимают необязательный `idempotency_key`. Запись отклоняется в зашифрованном аккаунте, в архивном аккаунте (`forbidden`) и в архивной поездке (`trip_archived`) и ограничена: 60 изменений и 20 удалений на подключение за 10 минут.

Все инструменты, кроме `list_accounts`, принимают `account_id`, если в подключении несколько аккаунтов. Инструмент-список возвращает не больше 200 строк; расходы, доходы и строки чеков листаются через `limit` (по умолчанию 50) и `cursor`.

Ограничения: тело ≤ 128 КБ; пакет JSON-RPC (тело-массив) — `400` / `-32600`. Каждый вызов инструмента расходует одну единицу того же лимита на грант и на клиента, что и REST; `initialize` и `tools/list` не учитываются.

---

## Общие группы

Постоянные группы расходов (квартира, поездка, общие продукты): их создаёт пользователь приложения, а друзья **без аккаунта** пользуются ими по ссылке в браузере — кто платил, балансы, «кто кому должен», расчёты. Бесплатно на любом тарифе. См. `docs/wiki/features/shared-groups.md`.

Группы **не привязаны к аккаунту**: на всех маршрутах только `JwtAuthGuard`, заголовок `X-Account-Id` игнорируется, `AccountContextGuard` и `ViewerBlockGuard` не применяются. Маршруты под `/groups/:groupId` добавляют `GroupMemberGuard` (действующая запись участника вызывающего; не участник получает `404`, а не `403`), а там, где указано, — `GroupOwnerGuard` (только владелец; группу без владельца не проходит никто) и `GroupActiveGuard` (архивная группа доступна только на чтение: `403 GROUP_ARCHIVED`). Любой id участника, расхода, расчёта или позиции из тела или пути сервис заново привязывает к группе. Большинство изменяющих запросов возвращает обновлённый `GroupDetail` (`packages/shared-types/src/dto/group.ts`).

Лимиты: не больше 20 активных групп во владении (`GROUP_LIMIT`), 50 участников в группе (`GROUP_MEMBER_LIMIT`), 5000 расходов в группе (`EXPENSE_LIMIT`), 20 долей в одном расходе.

### Группы и участники

| Метод | Путь | Гарды | Назначение |
|-------|------|-------|------------|
| `GET` | `/groups` | — | Группы вызывающего: `GroupSummary[]` (`id`, `name`, `emoji`, `currencyCode`, `status`, `memberCount`, `myBalance`) |
| `POST` | `/groups` | — | Создать: `{ name (1-60), emoji?, currencyCode, myDisplayName? (1-40), memberNames?: string[] (≤49) }` → `GroupDetail` |
| `GET` | `/groups/preview?guestToken=` | лимит 20/мин | Что приложение показывает перед вступлением по ссылке: `GroupJoinPreview` (название, статус, `alreadyMember`, свободные имена) |
| `POST` | `/groups/join` | лимит 10/мин | `{ guestToken, memberId?, displayName? }` — занять свободное имя или вступить новым участником. `409 MEMBER_TAKEN`, если имя успели занять |
| `POST` | `/groups/link-guest` | лимит 10/мин | `{ code, merge? }` — погасить одноразовый код из `POST /g/:token/link` и привязать вызывающего к этому гостю. `410 LINK_CODE_INVALID`; `409 ALREADY_MEMBER` (повтор с `merge: true` сливает гостевую запись с записью вызывающего) |
| `GET` | `/groups/:groupId` | участник | `GroupDetail`: участники, балансы, `suggestedTransfers`, `ledgerVersion`, `guestUrl`, `myShareThisMonth`, `hasOpenItemClaims` |
| `GET` | `/groups/:groupId/activity?before=&limit=` | участник | `GroupActivityPage` (расходы, расчёты, события участников), сначала новые; `limit` 1-100, курсор `nextBefore` |
| `GET` | `/groups/:groupId/fx-preview?currency=` | участник, лимит 30/мин | `GroupFxPreview`: курс провайдера — сколько стоит 1 `currency` в валюте группы; `null`, если курс неизвестен |
| `PATCH` | `/groups/:groupId` | владелец, активна | `{ name?, emoji?, guestAccess?, currencyCode? }` (после первого расхода валюту сменить нельзя: `CURRENCY_LOCKED`) |
| `POST` | `/groups/:groupId/rotate-link` | владелец | Новый гостевой токен; **сбрасывает все привязки гостей**. → `{ guestUrl }` |
| `POST` | `/groups/:groupId/owner` | владелец, активна, лимит 10/мин | `{ memberId }` — передать владение действующему участнику с аккаунтом в приложении |
| `POST` | `/groups/:groupId/adopt` | участник, активна, лимит 10/мин | Забрать группу, оставшуюся без владельца (только тем, кто состоял в ней до этого) |
| `POST` | `/groups/:groupId/archive` | владелец | `{ force? }` — `409 OPEN_BALANCES`, пока балансы не сведены, если не передан `force: true` |
| `DELETE` | `/groups/:groupId` | владелец | Удалить группу. `204` |
| `POST` | `/groups/:groupId/members` | участник, активна | `{ displayName }` — добавить участника-заглушку (гостя) → `GroupMember` |
| `PATCH` | `/groups/:groupId/members/:memberId` | участник, активна | `{ displayName?, paymentMethod?, paymentHandle? }` — переименовать (сам участник или владелец); платёжные реквизиты меняет только сам участник |
| `DELETE` | `/groups/:groupId/members/:memberId` | участник, активна | Удалить (себя, а владелец — любого). `OWNER_CANNOT_LEAVE`, `NONZERO_BALANCE`, `MEMBER_HAS_OPEN_CLAIMS`. `204` |
| `POST` | `/groups/:groupId/members/:memberId/reset-claim` | владелец, активна, лимит 10/мин | Освободить занятое гостем имя (вместе с его реквизитами) без смены ссылки; для участников с аккаунтом запрещено (`404`); `409 NOT_CLAIMED`, если имя никем не занято |
| `POST` | `/groups/:groupId/members/:memberId/merge` | участник, активна, лимит 10/мин | `{ intoMemberId }` — слить две записи участников. Запись с аккаунтом остаётся всегда; из двух гостей остаётся `intoMemberId`; два участника с аккаунтом — `409 BOTH_APP_USERS` |

### Расходы, позиции, расчёты

| Метод | Путь | Гарды | Назначение |
|-------|------|-------|------------|
| `POST` | `/groups/:groupId/expenses` | участник, активна | Создать (тело ниже) → `GroupDetail` |
| `PATCH` | `/groups/:groupId/expenses/:expenseId` | участник, активна | Изменить; только автор, плательщик или владелец |
| `DELETE` | `/groups/:groupId/expenses/:expenseId` | участник, активна | Удалить; только автор, плательщик или владелец → `GroupDetail` |
| `GET` | `/groups/:groupId/expenses/:expenseId/items` | участник | Позиции и их разбор в постатейном расходе: `GroupExpenseItemsView` |
| `PUT` | `/groups/:groupId/expenses/:expenseId/claims/me` | участник, активна, лимит 30/мин | `{ itemIds }` — свои позиции (любой действующий участник, пока открыто 7-дневное окно, позже — только плательщик, автор или владелец: `409 CLAIMS_CLOSED`). Больше 10 изменений на участника и чек за час — `429 CLAIMS_BUSY` |
| `PUT` | `/groups/:groupId/expenses/:expenseId/claims` | участник, активна, лимит 30/мин | `{ claims: [{ memberId, itemIds, shareBp? }] }` (1-50) — позиции любого участника; плательщик, автор или владелец |
| `POST` | `/groups/:groupId/expenses/:expenseId/claims/close` | участник, активна, лимит 10/мин | `{ reopen? }` — закрыть или снова открыть разбор; плательщик, автор или владелец |
| `POST` | `/groups/:groupId/settlements` | участник, активна | Записать платёж (см. ниже) |
| `DELETE` | `/groups/:groupId/settlements/:settlementId` | участник, активна | Аннулировать платёж (кто записал, получатель или владелец); в истории он остаётся |

```http
POST /groups/:groupId/expenses
Authorization: Bearer <token>
Content-Type: application/json

{
  "clientRequestId": "b1f0c2d9-7a1e",
  "description": "Продукты",
  "amount": 120.00,
  "date": "2026-11-20",
  "paidByMemberId": "member-uuid",
  "splitType": "equal",
  "shares": [{ "memberId": "member-uuid" }, { "memberId": "member-uuid-2" }],
  "currencyCode": "EUR",
  "fxRate": 4.27
}
```

`clientRequestId` (8-64 символа, не может начинаться с `bot:`) делает создание идемпотентным. `splitType`: `equal`, `exact`, `percentage`, `shares` (у доли есть `value`, если тип этого требует). **Постатейный** расход вместо `splitType`/`shares` передаёт `items: [{ name, totalPrice, lineDiscount? }]` (1-100) и необязательный `discountAmount`; участники разбирают позиции 7 дней, а всё неразобранное остаётся за плательщиком. Сумма в валюте, отличной от валюты группы, конвертируется **один раз, при записи** (`amount` всегда хранится в валюте группы); `fxRate` — необязательный ручной курс, не дальше чем в 3 раза от курса провайдера (`FX_RATE_IMPLAUSIBLE`). Если курс неизвестен, а `fxRate` не передан — `400 FX_RATE_UNAVAILABLE`, ничего не записывается.

```http
POST /groups/:groupId/settlements
Content-Type: application/json

{ "clientRequestId": "c4a7e1f2-90bd", "fromMemberId": "member-uuid", "toMemberId": "member-uuid-2", "amount": 40.00, "method": "blik", "ledgerVersion": 17 }
```

Вызывающий должен быть `from` или `to`. `from` должен быть должен, `to` — ждать денег; сумма сверяется с **текущими** балансами и сохраняется урезанной до `min(долг, причитающееся)`, так что платёж никогда не меняет знак баланса (`400 SETTLEMENT_EXCEEDS_BALANCE` с полем `reason`). `ledgerVersion` — версия, по которой считалась форма: если журнал успел измениться, ответ `409 LEDGER_CHANGED`. `method`: `blik`, `revolut`, `paypal`, `cash`, `other`.

### Учитывать мою долю в бюджете (зеркало по желанию)

Записывает долю вызывающего в каждом расходе группы в один из его собственных аккаунтов как личные расходы и связывает его реальные денежные движения по группе, чтобы они не считались дважды. `JwtAuthGuard` + `GroupMemberGuard` + лимиты на каждом маршруте; `GroupActiveGuard` **нет** (в архивной группе зеркало всё ещё можно выключить, связать или отвязать). Целевой аккаунт проверяется при каждой записи: вызывающий — владелец или редактор, аккаунт активен и без сквозного шифрования.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/groups/:groupId/budget-mirror` | `GroupBudgetMirrorView` (`status`: `off` / `active` / `paused`, с причиной паузы) |
| `PUT` | `/groups/:groupId/budget-mirror` | `{ accountId, categoryId? }` — включить или сменить аккаунт. Учёт идёт с 1-го числа текущего месяца. Общий аккаунт может выбрать только его владелец (`403 MIRROR_ACCOUNT_SHARED_NEEDS_OWNER`) |
| `DELETE` | `/groups/:groupId/budget-mirror` | Выключить: строки долей и все пометки связей снимаются одной транзакцией. `204` |
| `GET` | `/groups/:groupId/budget-links` | `GroupBudgetLinksView`: связанные движения, предложения, личные записи |
| `POST` | `/groups/:groupId/budget-links` | `{ kind: "payer_expense" \| "settlement_out" \| "settlement_in", groupExpenseId?, settlementId?, expenseId?, incomeId? }` — связать движение по группе с личной записью |
| `POST` | `/groups/:groupId/budget-links/suggestions/:suggestionId/accept` | Принять предложенную связь |
| `POST` | `/groups/:groupId/budget-links/suggestions/:suggestionId/reject` | Отклонить (больше не предлагается) |
| `DELETE` | `/groups/:groupId/budget-links/:linkId` | Отвязать |

### Гостевая страница (`/g/:token`)

Публичная, **без аутентификации**: HTML рендерится на сервере, без скриптов, вне `/api/v1` (`'g/(.*)'` в `global-prefix-exclusions.ts`); соседи — `/s/` (разделение чека) и `/sl/` (список покупок). Каждый POST — обычная форма, ответ `303` обратно на `/g/:token`. Гостя определяет только cookie `abg_m` (случайный секрет устройства; в базе лежит его sha256) с путём `/g/<token>`, и никогда — поле формы. Формы с cookie несут поле CSRF; вступление и восстановление вместо этого проверяются по `Sec-Fetch-Site` / `Origin`. Каждая запись списывается с почасовых лимитов на участника и на группу в Redis; при сбое Redis запись отклоняется. Неизвестный токен, группа с `guestAccess = false` и удалённая группа отдают побайтно одинаковую страницу «не найдено».

| Метод | Путь | Лимит | Назначение |
|-------|------|-------|------------|
| `GET` | `/g/:token` | 30/мин | Страница группы (у архивной — только чтение) |
| `GET` | `/g/:token/activity?before=` | 30/мин | Более старая история |
| `POST` | `/g/:token/join` | 5/мин | Выбрать имя или вступить новым гостем; ставит cookie и один раз показывает код восстановления |
| `POST` | `/g/:token/restore` | 5/мин | Восстановить себя на другом устройстве; код передаётся в теле, никогда в URL |
| `POST` | `/g/:token/expenses` | 10/мин | Добавить расход (поровну или точными суммами) |
| `POST` | `/g/:token/expenses/:expenseId/delete` | 10/мин | Удалить расход, который добавил сам гость |
| `POST` | `/g/:token/expenses/:expenseId/claims` | 10/мин | Отметить свои позиции в открытом постатейном расходе |
| `POST` | `/g/:token/settle` | 10/мин | Записать платёж |
| `POST` | `/g/:token/settlements/:settlementId/void` | 10/мин | Аннулировать платёж (кто записал или получатель) |
| `POST` | `/g/:token/payment-info` | 10/мин | Указать свои реквизиты для получения денег |
| `POST` | `/g/:token/link` | 5/мин | Выпустить одноразовый код (10 мин) и передать его в приложение или веб-приложение, которое гасит его через `POST /groups/link-guest` |
| `POST` | `/g/:token/forget` | 10/мин | «Это не я»: стереть cookie и привязку этого участника |

Ссылки, которые выдаёт API, строятся от `GROUP_SHARE_BASE_URL` (в продакшене это `https://ai-budget.pl` — nginx отвечает 302 на страницу API), иначе от `APP_PUBLIC_URL`, иначе от `https://api.ai-budget.pl`. Ранбук: `docs/ops/group-short-link.md`.

---

## Недавно удалённые

30 дней, в течение которых мягко удалённый расход или доход можно увидеть в списке и восстановить. См. `docs/wiki/features/recently-deleted.md`.

JWT + `X-Account-Id` (`JwtAuthGuard + AccountContextGuard`). Наблюдатели видят список, но восстанавливать не могут.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/recently-deleted?limit=100` | Мягко удалённые расходы и доходы аккаунта за последние 30 дней, сначала свежие. `limit` 1-200 (по умолчанию 100). → `{ data: [{ entityType, id, clientId, amount, currencyCode, description, date, categoryId, ..., encryptedPayload, deletedAt }], retentionDays: 30 }` |
| `POST` | `/recently-deleted/restore` | `{ "items": [{ "entityType": "expense" \| "income", "id": "<id или clientId>" }] }` (1-200 элементов) → `{ restored: [...], skipped: [{ entityType, id, reason }] }` |

Колонки `deletedAt` нет: временем удаления считается `updatedAt`. `id` — серверный PK или `clientId` с устройства. `reason` у пропущенного элемента: `not_found`, `expired` (старше 30 дней), `debt_deleted` (погашение, чей долг всё ещё удалён), `transfer_deleted` (доход, чей перевод между аккаунтами всё ещё удалён). Восстановление увеличивает `syncVersion`, чтобы другие устройства снова подтянули запись. Ничего не удаляется окончательно: записи старше 30 дней просто пропадают из списка.

---

## История правок транзакций

В общем аккаунте (от 2 участников) каждая правка расхода или дохода, затронувшая отслеживаемое поле (`amount`, `currencyCode`, `categoryId`, `description`, `merchant`, `date`), сохраняется вместе с автором и разницей значений. См. `docs/wiki/features/transaction-edit-history.md`.

JWT + `X-Account-Id` (`JwtAuthGuard + AccountContextGuard`).

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/expenses/:id/revisions` | История правок расхода |
| `GET` | `/incomes/:id/revisions` | История правок дохода |

`:id` — серверный PK или `clientId` с устройства. **Ответ** `200 OK` — сначала новые, не больше 20 (для каждой транзакции хранятся только 20 последних):

```json
[
  {
    "id": "revision-uuid",
    "userId": "user-uuid",
    "userName": "Anna",
    "createdAt": "2026-11-20T10:15:00.000Z",
    "changes": {
      "amount": { "from": 12, "to": 15 },
      "categoryId": { "from": "Продукты", "to": "Рестораны" }
    }
  }
]
```

Вместо id в `categoryId` возвращаются названия категорий. В аккаунтах с одним участником и для зашифрованных записей ничего не сохраняется; в аккаунте с шифрованием уровня 1 и выше `description` и `merchant` в разницу не попадают. Для приватного расхода другого участника список пуст.

---

## Чистый капитал

Деньги + инвестиции + долги перед пользователем − долги самого пользователя по всем аккаунтам, в которых он состоит: сейчас и на конец каждого из 12 последних месяцев, в валюте отображения. См. `docs/wiki/features/net-worth.md`.

```http
GET /net-worth?exclude=<account-id>,<account-id>
Authorization: Bearer <token>
```

Привязка к пользователю: только `JwtAuthGuard`, заголовок `X-Account-Id` не нужен. `exclude` — список id аккаунтов через запятую, которые пользователь отключил (учитываются первые 100); он сужает набор аккаунтов, где пользователь состоит, и никогда не служит белым списком. Аккаунты с шифрованием уровня 2 перечисляются, но не суммируются. Результат кэшируется на 10 минут по пользователю, валюте и набору исключений (запись кэш не сбрасывает).

**Ответ** `200 OK` — `NetWorthResponse` (`packages/shared-types/src/dto/insights.ts`):

```json
{
  "currencyCode": "PLN",
  "current": { "cash": 12500, "investments": 8300, "owedToMe": 400, "debts": 1200, "net": 20000 },
  "history": [
    { "month": "2025-12", "cash": 11000, "investments": 7600, "owedToMe": 0, "debts": 1500, "net": 17100, "approximate": false }
  ],
  "accounts": [
    { "id": "account-uuid", "name": "Personal", "type": "personal", "included": true, "encrypted": false, "archived": false, "net": 18000 }
  ],
  "fxApproximate": false,
  "computedAt": "2026-11-28T09:00:00.000Z"
}
```

В `history` 12 записей, от старых к новым; последняя — текущий месяц на сейчас. Месяц помечен `approximate`, если на его конец у какого-то актива не было цены и он оценён по средней цене покупки. Прошлые месяцы пересчитываются по курсам на конец того месяца; сумма без курса не учитывается и выставляет `fxApproximate`. `net` у аккаунта равен `null`, если он исключён или зашифрован.

---

## Автомобили

Автомобили аккаунта, заправки (`FuelLog`) и прочие расходы на машину (`VehicleCost`), привязанные к уже существующим расходам, а также расход топлива и стоимость владения. См. `docs/wiki/features/vehicle-fuel-log.md`.

На всех маршрутах JWT + контекст аккаунта; все изменяющие запросы закрыты для наблюдателей (`ViewerBlockGuard`). `:expenseId` принимается как серверный PK или как `clientId` устройства; записывается всегда найденный PK. Суммы возвращаются в валюте пользователя (`user.currencyCode`); сумма без известного курса в итоги не попадает и выставляет `fxApproximate: true`.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/vehicles` | Автомобили аккаунта, от старых к новым, включая архивные (`archivedAt`), каждый со своими привязанными `insurancePolicies` |
| `POST` | `/vehicles` | Создать: `{ "name": "Golf", "fuelType": "diesel" }`. `name` до 60 символов; `fuelType` — `petrol` (по умолчанию), `diesel`, `lpg`, `electric`, `hybrid`, `other` |
| `PATCH` | `/vehicles/:id` | Изменить `name`, `fuelType`, даты продления `nextInsuranceDate`, `nextInspectionDate`, `nextServiceDate` (`YYYY-MM-DD`), `nextServiceOdometer`, `serviceIntervalKm` (≥ 1), `lastServiceKm`. `null` очищает поле. Отправляйте только изменённые поля: повторно присланный `nextServiceOdometer`, `serviceIntervalKm` или `lastServiceKm` заново взводит уже отправленное напоминание по пробегу |
| `DELETE` | `/vehicles/:id` | Мягкое удаление. `{ "success": true }` |
| `POST` | `/vehicles/:id/archive` | В архив (продан): `{ "soldAt"?, "salePrice"?, "saleCurrencyCode"? }`, валюта по умолчанию — валюта пользователя. История остаётся, правила категорий перестают действовать |
| `POST` | `/vehicles/:id/restore` | Вернуть из архива; правила снова действуют. Возвращает автомобиль с `rulesApplied` |
| `POST` | `/vehicles/:id/move` | `{ "targetAccountId": "uuid" }` — в другой аккаунт, где вызывающий владелец или редактор. `409 VEHICLE_IN_USE`, пока у машины есть заправка или расход на живом расходе; правила категорий не переносятся |
| `GET` | `/vehicles/:id/stats` | л/100 км (метод полного бака), стоимость километра и 100 км, последняя цена литра, ряд по интервалам, `ownership` (последние 12 календарных месяцев по видам, среднее в месяц, км, стоимость км; взносы по привязанным страховым полисам входят в `insurance`), `latestOdometerKm`, `serviceForecast` |
| `GET` | `/vehicles/:id/history?months=12` | Экран автомобиля за один период: `months` — `3`, `6`, `12` (по умолчанию), `24` или `0` (всё время), иное — `400`. Каждый месяц окна по видам, итог, `perMonth`, км, отрезки расхода топлива, заканчивающиеся в окне, все заправки и расходы от новых к старым, а также `latestOdometerKm`, `serviceForecast` и `lifetime` (`{ total, salePrice, netCost }`) |
| `GET` | `/vehicles/:id/fuel-logs` | Заправки на живых расходах, сначала с самой поздней датой расхода, при равной дате — с большим пробегом |
| `PUT` | `/vehicles/:id/fuel-logs/:expenseId` | Записать или заменить заправку на расходе: `{ "liters": 42.5, "odometerKm": 123456, "isFullTank": true }`. `isFullTank` по умолчанию `true`. Удаляет `VehicleCost` этого расхода, если он был |
| `GET` | `/vehicles/fuel-logs/:expenseId` | `{ "fuelLog": ..., "cost": { vehicleId, kind, source } }` для расхода; отсутствующее — `null`, никогда не 404 |
| `DELETE` | `/vehicles/fuel-logs/:expenseId` | Убрать заправку с расхода |
| `GET` | `/vehicles/:id/costs` | Нетопливные расходы автомобиля |
| `PUT` | `/vehicles/:id/costs/:expenseId` | Отметить расход как расход на машину: `{ "kind": "service" }`. `kind`: `fuel` (сумма без литров), `service`, `insurance`, `parking`, `tax`, `other`. Удаляет заправку этого расхода; `service` сбрасывает счётчик сервисного интервала |
| `POST` | `/vehicles/:id/costs/bulk` | `{ "expenseIds": [...], "kind": "parking" }` (до 500 id). Расходы с заправкой пропускаются. Ответ `{ assigned, skipped, notFound }` |
| `DELETE` | `/vehicles/costs/:expenseId` | Снять расход на машину с расхода. Строка остаётся «надгробием» с `kind: "none"`, чтобы правило категории не вернуло её |
| `GET` | `/vehicles/:id/category-rules` | `{ "rules": [{ categoryId, kind, ids }] }`; в `ids` — PK и `clientId`, чтобы телефон сопоставил свои локальные id категорий |
| `PUT` | `/vehicles/:id/category-rules` | Заменить правила: `{ "rules": [{ "categoryId": "...", "kind": "insurance" }] }` (до 30). Категория должна быть живой категорией расходов аккаунта или глобальной; хранится как PK и применяется сразу. Ответ — правила и `{ attributed, released }`. `400 ARCHIVED` для архивного автомобиля |

`/vehicles/fuel-logs/:expenseId` и `/vehicles/costs/:expenseId` намеренно объявлены раньше маршрутов с `:id`.

---

## Питомцы

Питомцы аккаунта и расходы на них (`PetCost`): один расход — один питомец — один вид. См. `docs/wiki/features/pet-costs.md`.

JWT + контекст аккаунта; все изменяющие запросы закрыты для наблюдателей. Id расхода — PK или `clientId`, записывается найденный PK. Суммы в валюте пользователя, с `fxApproximate`, как у автомобилей.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/pets` | Питомцы аккаунта, от старых к новым, включая архивных (`archivedAt`) |
| `POST` | `/pets` | Создать: `{ "name": "Yoka", "species": "dog", "birthday": "2022-04-01", "nextVaccinationDate": "...", "nextParasiteTreatmentDate": "...", "categoryRules": [...] }`. `name` до 60 символов; `species` — `dog` (по умолчанию), `cat` или `other` |
| `PATCH` | `/pets/:id` | Те же поля; `null` очищает дату. `categoryRules` (`[{ categoryId, kind }]`, до 30) заменяет правила и сразу их применяет; `400 ARCHIVED` для архивного питомца |
| `DELETE` | `/pets/:id` | Мягкое удаление; строки, созданные его правилами, освобождаются. `{ "success": true }` |
| `POST` | `/pets/:id/archive` | В архив: история остаётся, правила и напоминания прекращаются |
| `POST` | `/pets/:id/restore` | Вернуть из архива; правила снова действуют. Возвращает питомца с `rulesApplied` |
| `GET` | `/pets/:id/history?months=12` | Расходы по календарным месяцам и видам, итог, среднее в месяц, `yearTotal` (текущий год, не зависит от периода). `months`: `3`, `6`, `12` (по умолчанию), `24`, `0` — всё время; иное — `400` |
| `GET` | `/pets/:id/costs` | Расходы питомца |
| `PUT` | `/pets/:id/costs/:expenseId` | `{ "kind": "vet" }` — `food`, `vet`, `grooming`, `supplies`, `insurance`, `other` |
| `POST` | `/pets/:id/costs/bulk` | `{ "expenseIds": [...], "kind": "food" }` (до 500). Ответ `{ assigned, notFound }` |
| `GET` | `/pets/costs/:expenseId` | `{ "cost": { petId, kind, source } \| null }` — никогда не «надгробие» и не 404 |
| `DELETE` | `/pets/costs/:expenseId` | Снять расход на питомца с расхода. Если категорию расхода забирает правило живого питомца, остаётся «надгробие» `kind: "none"`, чтобы правило не вернуло строку; иначе строка удаляется. Повторное удаление «надгробия» — `404` |
| `GET` | `/pets/:id/category-rules` | `{ "rules": [{ categoryId, kind, ids }] }` (`ids` = PK + `clientId`). Правила записываются через `POST`/`PATCH /pets/:id` |

Ответы `POST`/`PATCH` содержат `rulesApplied: { attributed, released }`, если был передан `categoryRules`. Ежедневный крон (08:15 UTC) присылает пуш за 14 и за 2 дня до даты прививки и обработки от паразитов — под переключателем уведомлений `subscription_renewal`.

---

## Дети

Расходы на детей: целый расход (с долями) или отдельная строка чека относится к ребёнку. Итоги считает устройство; сервер хранит связи и собирает PDF-выписку для Pro. Модель нигде не вызывается. См. `docs/wiki/features/child-costs.md`.

JWT + контекст аккаунта. Наблюдатели читают (и могут запрашивать подсказки); остальные изменения закрыты для них. Дети также синхронизируются через `/sync` (`child`, `expense_child`).

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/children?includeArchived=true` | Дети аккаунта; архивные — только с `includeArchived=true` |
| `POST` | `/children` | `{ "name": "Ola", "color": "#FF8800", "clientId": "..." }`. `name` до 40 символов, `color` — `#RRGGBB`. Идемпотентен по `clientId`. Имя сохраняется как прислано, поэтому на зашифрованном аккаунте ребёнка создают через `/sync`: он хранит шифртекст, а вместо имени — `enc:<clientId>` |
| `PATCH` | `/children/:id` | `name`, `color`, `archived: true \| false`. `409` при повторяющемся имени |
| `DELETE` | `/children/:id` | Мягкое удаление, только если на ребёнка ничего не отнесено и не привязано детское пособие; иначе `409 CHILD_IN_USE` (нужно архивировать) |
| `POST` | `/children/:id/move` | `{ "targetAccountId", "name" }`, а для зашифрованного аккаунта-получателя — `{ "targetAccountId", "encryptedPayload", "encryptionKeyVersion" }` (иначе `400 ENCRYPTION_REQUIRED`). Только ребёнок без отнесённых расходов (`409 CHILD_IN_USE`), только в аккаунт, который вызывающий может редактировать; `409 NAME_TAKEN` при совпадении имени. Правила по товарам сбрасываются |
| `GET` | `/children/:id/categories` | `{ categoryIds, matchIds }` — категории ребёнка; `matchIds` добавляет их `clientId` |
| `PUT` | `/children/:id/categories` | `{ "categoryIds": [...] }` (до 50, живые категории расходов аккаунта или глобальные). Заменяет их и сразу относит подходящие расходы; ответ `{ categoryIds, matchIds, attributed, released }` |
| `POST` | `/children/suggestions` | `{ "names": ["Pampers 4", ...] }` (до 500) → выученные подсказки «товар → ребёнок» по нормализованному названию. `200`; это чтение, поэтому доступно и наблюдателям. Сами не применяются никогда |
| `POST` | `/children/:id/statement` | PDF-выписка («zestawienie»): `{ "from": "2026-01-01", "to": "2026-06-30", "locale": "pl" }`. **Pro** (`SubscriptionTierGuard`), только редакторы и владельцы, не больше 24 месяцев и только при `encryptionTier` аккаунта 0 (иначе `403 ENCRYPTED_ACCOUNT`). Валюта — `currencyCode` пользователя. Ответ — `application/pdf` вложением |
| `PUT` | `/expenses/:id/children` | Отнесение целого расхода: `{ "childIds": [...], "shares": [0.5, 0.5] }` (до 20). По умолчанию доли равные; каждая в (0, 1], сумма 1. Снимает отнесение строк этого расхода. Ответ `[{ expenseId, childId, share }]` |
| `PATCH` | `/expenses/:expenseId/items/:itemId/child` | Отнесение строки чека: `{ "childId": "..." \| null }`. Выбор ребёнка мягко удаляет связи целого расхода и обучает правило «товар → ребёнок». `204` |

Ограничения приложения с чеками: `CHILD_STATEMENT_MAX_RECEIPTS` (150), `CHILD_STATEMENT_MAX_RECEIPT_BYTES` (40 МБ), `CHILD_STATEMENT_MAX_RECEIPT_IMAGE_BYTES` (3 МБ).

---

## Коммунальные услуги

Показания потребления по коммунальным счетам (электричество, газ, вода, отопление): по ним видно, вырос счёт из-за большего потребления или из-за цены. См. `docs/wiki/features/utility-bill-readings.md`.

JWT + контекст аккаунта; изменения закрыты для наблюдателей. Id расхода — PK или `clientId`, записывается найденный PK.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/utilities/summary?property=Flat` | По каждому виду: месяцы с потреблением, стоимостью (в `currencyCode` пользователя) и ценой за единицу; `yearOverYear`, когда вид охватывает 12+ месяцев; `priceNudge`, когда цена за единицу в последнем месяце больше чем на 10% выше средней за предыдущие (до трёх) месяцы — нужно хотя бы два месяца с ценой. Плюс `properties` (все метки объектов) и `fxApproximate`. `property` фильтрует по метке. Запланированные и удалённые расходы не учитываются |
| `GET` | `/utilities/costs?property=Flat` | Стоимость каждой услуги за последние 12 месяцев по месяцу оплаты, в `currencyCode` пользователя; потребление не нужно. → `{ currencyCode, fxApproximate, total, services: [{ service, total, months: [{ month, amount, bills }] }], ignored }` |
| `PUT` | `/utilities/bill-service` | `{ "expenseId": "…", "service": "rent" }`. Указывает, за какую услугу счёт; действует и на другие счета этого продавца, кроме случая, когда расход приватный или зашифрован. `service`: услуга плана, `none` (не счёт) или `null` (снова определять по названию). У каждого месяца в `/utilities/costs` есть `bills`; расходы с `none` лежат в `ignored` |
| `GET` | `/utilities/readings/:expenseId` | Показание расхода или `null` |
| `POST` | `/utilities/read-document` | `{ "expenseId": "…", "documentId": "…" }` для прикреплённого документа, `{ "expenseId": "…", "receipt": true }` для сохранённого с расходом чека (все его фото) или `{ "name", "mimeType", "dataBase64" }` (PDF, JPEG, PNG, WebP, до 5 МБ). Читает счёт или график платежей с помощью ИИ и ничего не сохраняет: `type` (`bill`, `payment_plan`, `other`), `kind`, период, `consumption`, `unit`, показания счётчика, `fixedCost` с налогом, `bill` (поставщик, тариф, конец договора, все начисления) и `payments`. Расходует один запрос ИИ. `400`/`502` `document_unreadable`, `409` `documents_encrypted` для зашифрованного счёта |
| `PUT` | `/utilities/readings/:expenseId` | `{ "kind": "electricity", "consumption": 212.4, "unit": "kwh", "propertyLabel": "Flat" }`. `kind`: `electricity`, `gas`, `water`, `heating`; `unit`: `kwh`, `m3`, `gj`; `propertyLabel` до 60 символов. Сохраняет `unitPrice` = сумма / потребление в валюте самого расхода. Необязательные данные счёта: `periodStart`, `periodEnd`, `meterFrom`, `meterTo`, `fixedCost` (платежи с налогом, не зависящие от потребления) и `bill`; отсутствующее поле счёта сохраняет прежнее значение, `null` очищает, а отсутствующий `propertyLabel` стирает метку. Период задаётся обеими датами (`400 invalid_period`), `fixedCost` должен быть меньше суммы (`400 fixed_cost_too_large`). Показание относится к месяцу середины периода, а без периода — к месяцу расхода. При заданном `fixedCost` `unitPrice` = (сумма − fixedCost) / потребление |
| `DELETE` | `/utilities/readings/:expenseId` | Удалить показание. `{ "success": true }` |

### Планы оплат

Покупки в рассрочку и авансовые платежи за услуги для дома. Подробнее: `docs/wiki/features/installment-plans.md`.

JWT + контекст аккаунта; запись закрыта для наблюдателей. План бывает `active`, `completed` или `cancelled`. `service` — `electricity`, `gas`, `water`, `heating`, `internet`, `phone`, `waste`, `rent`, `insurance` или `other`.

| Метод | Путь | Описание |
|-------|------|----------|
| `GET` | `/installments` | Планы с платежами (`?status=active`) |
| `POST` | `/installments` | Равные части (`totalAmount`, `paymentCount` 2–120, `intervalUnit` `week`/`month`, `intervalCount` 1–12, `firstDueDate`) или таблица до 120 строк: `{ "name": "Gas", "currencyCode": "PLN", "service": "gas", "payments": [{ "dueDate": "2027-01-01", "amount": 691 }] }`. Строка с `"paid": true` не создаёт расход |
| `POST` | `/installments/:id/payments/:paymentId/pay` | `{ "date": "2027-01-01" }` создаёт расход; `{ "expenseId": "…" }` привязывает уже записанный |
| `POST` | `/installments/:id/payments/:paymentId/undo` | `{ "removeExpense": false }` снова делает неоплаченным последний оплаченный платёж; досрочное погашение отменяется целиком, а привязанный расход никогда не удаляется |
| `GET` | `/installments/:id/matches` | Записанные расходы, похожие на платежи плана: та же валюта, сумма в пределах 1 единицы или 1%, от 15 дней до срока и до 31 дня после. `repeats` — повторяющийся расход. `likely` — подходит и название или категория |
| `POST` | `/installments/:id/link` | `{ "links": [{ "paymentId": "…", "expenseId": "…" }] }` привязывает их; неоплаченный платёж становится оплаченным, расход не создаётся |
| `GET` | `/installments/:id` | Один план |
| `GET` | `/installments/by-expense/:expenseId` | План, который оплачивает расход: `{ payment: { planId, paymentId, planName, seq, paymentCount, payoffCount } \| null }` |
| `GET` | `/installments/committed?from=2027-01-01&to=2027-01-31` | Неоплаченные суммы по валютам за период; `&scope=purchases` исключает домашние услуги |
| `GET` | `/installments/:id/payoff-candidates?amount=500&date=2027-01-10` | До 5 записанных расходов, похожих на досрочное погашение: та же сумма и валюта, в пределах 7 дней |
| `POST` | `/installments/:id/payoff` | `{ "amount": 500, "date": "2027-01-10" }` или `expenseId`, чтобы привязать записанный расход. Погашает остаток плана одним расходом |
| `PATCH` | `/installments/:id` | Изменить `name`, `categoryId`, `service` (только если он у плана есть) и неоплаченные платежи: `{ "payments": [{ "id", "amount", "dueDate" }] }`, даты по порядку |
| `DELETE` | `/installments/:id` | Отменить план: неоплаченные платежи становятся `skipped`. `204` |

---

## Расчётный цикл карты

Расчётный цикл кредитной карты: аккаунт помечается как кредитная карта — день выписки, день платежа и необязательный кредитный лимит. См. `docs/wiki/features/card-statement-cycle.md`.

Все маршруты требуют `Authorization: Bearer <token>` + `X-Account-Id`. Запись для зрителей закрыта (`ViewerBlockGuard`). Одна настройка на аккаунт; ограничений по тарифу нет.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/card-cycles` | Сводка по карте аккаунта в виде списка: `[]`, если настройки нет, иначе один `CardCycleSummary` |
| `PUT` | `/card-cycles` | Создать или заменить настройку: `{ "statementDay": 1-31, "dueDay": 1-31, "creditLimit"?: number \| null, "currencyCode": "PLN" }`. `creditLimit` от 0.01 до 1 000 000 000, 2 знака после запятой. Возвращает сводку и сбрасывает состояние напоминания |
| `DELETE` | `/card-cycles` | Удалить настройку. `{ "success": true }` |

**`CardCycleSummary`**
```json
{
  "accountId": "uuid",
  "currencyCode": "PLN",
  "statementDay": 25,
  "dueDay": 15,
  "creditLimit": 5000,
  "cycleStart": "2026-10-26",
  "cycleEnd": "2026-11-25",
  "spent": 1240.5,
  "utilisation": 0.2481,
  "dueDate": "2026-12-15",
  "daysToDue": 17,
  "statementAmount": 980.0
}
```

- `cycleEnd` — день выписки; день 29–31 в коротком месяце сдвигается на последний день месяца. Граница цикла считается по дате операции (`Expense.date`).
- `spent` учитывает только расходы в валюте карты; удалённые, запланированные и split-receivable строки исключены. Пересчёта валют нет.
- `utilisation` — это `spent / creditLimit` (может быть больше 1), без лимита — `null`.
- `statementAmount` — сумма закрытой выписки, пока срок её оплаты не прошёл (или наступает сегодня), иначе `null`.

Ежедневный крон (09:00) за 3 дня до срока платежа отправляет владельцу аккаунта пуш с суммой закрытой выписки — не чаще одного раза на срок, при пустой выписке ничего не отправляется. Используется тип уведомлений `debt_reminder`.

---

## Лимиты по продавцам

Месячный лимит трат у одного продавца с пушем на 80% и 100%. От бюджетов не зависит. См. `docs/wiki/features/merchant-spending-caps.md`.

Все маршруты требуют `Authorization: Bearer <token>` + `X-Account-Id`. Запись для зрителей закрыта (`ViewerBlockGuard`).

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/merchant-caps` | Лимиты аккаунта с расходом за текущий календарный месяц, по алфавиту продавцов |
| `PUT` | `/merchant-caps` | Создать или изменить лимит для продавца: `{ "merchant": "Biedronka", "amount": 600, "currencyCode": "PLN" }`. `merchant` 1–120 символов, `amount` от 0.01 до 1 000 000 000 (2 знака). Upsert по `trim().toLowerCase()` имени продавца; состояние оповещений сбрасывается. Не больше 30 лимитов на аккаунт (`400`) |
| `DELETE` | `/merchant-caps/:id` | Удалить лимит. `{ "success": true }`; `404`, если в аккаунте его нет |

**Ответ по лимиту**
```json
{
  "id": "uuid",
  "merchantNormalized": "biedronka",
  "merchantLabel": "Biedronka",
  "amount": 600,
  "currencyCode": "PLN",
  "spent": 412.3,
  "percentUsed": 68.71666666666667
}
```

`spent` — полная сумма `Expense.amount` у этого продавца (точное совпадение без учёта регистра) в валюте лимита за календарный месяц, за вычетом привязанных возвратов в той же валюте и не ниже нуля; удалённые, запланированные и split-receivable строки исключены. Проверка идёт при каждой записи расхода, пуш отправляется с типом `budget_alert`, по одному разу на порог в месяц.

---

## Промо-газетки

Gazetka match: пользователь присылает скриншоты или PDF рекламной газетки магазина, сервер распознаёт её vision-моделью и возвращает только акции на товары, которые этот пользователь и так покупает, рядом с его обычной ценой. Админы могут загружать, проверять и публиковать газетки, из которых строится общий пуш об акциях. См. `docs/wiki/features/gazetka-match.md`; эксплуатация — `docs/ops/leaflets.md`.

### Пользовательские маршруты

`Authorization: Bearer <token>` + `X-Account-Id`. `ViewerBlockGuard` нет: зрители тоже могут читать газетки. Тела запросов проверяются Zod; некорректное тело даёт `400`.

| Метод | Путь | Назначение |
|-------|------|------------|
| `POST` | `/leaflets` | Начать газетку: `{ "source": "share" \| "picker" \| "upload" \| "pdf", "platform"?: "android" \| "web" \| "ios" \| null }` → `201` `{ id }`. Личная газетка живёт 7 дней (или до дня после её `validTo`) |
| `GET` | `/leaflets/budget` | Месячный лимит страниц: `{ used, limit, resetAt }` |
| `GET` | `/leaflets` | Активные личные газетки аккаунта (`LeafletResult[]`) |
| `GET` | `/leaflets/:id` | Одна газетка с совпадениями (`LeafletResult`) |
| `POST` | `/leaflets/:id/pages` | Распознать одну страницу: `{ "imageBase64": "...", "mimeType"?: "image/jpeg" }` → `200` `LeafletPageResult` |
| `POST` | `/leaflets/:id/pdf` | Распознать PDF в фоне: `{ "pdfBase64": "..." }` → `202` `{ id }`; результат опрашивается через `GET /leaflets/:id` |
| `POST` | `/leaflets/items/:itemId/added` | Отметить найденный товар как добавленный в список покупок. `204` |
| `POST` | `/leaflets/push-opened` | `{ "pushKey": "<uuid>" }` — пользователь открыл общий пуш; действует только в пределах его собственного журнала пушей. Всегда `204` |

**`LeafletResult`**
```json
{
  "id": "uuid",
  "chain": "Lidl",
  "validFrom": "2026-11-27",
  "validTo": "2026-11-30",
  "status": "done",
  "pagesRead": 4,
  "pagesUnreadable": 0,
  "pagesDropped": 0,
  "matches": [
    {
      "itemId": "uuid",
      "name": "Masło extra 200 g",
      "promoPrice": 5.99,
      "regularPrice": 7.49,
      "currencyCode": "PLN",
      "condition": "przy zakupie 2 szt.",
      "basketName": "maslo extra 200g",
      "usualPrice": 7.2
    }
  ],
  "unmatchedCount": 37
}
```

`status` — `reading`, `done` или `failed`; газетка в `reading` без прогресса 30 минут отдаётся как `failed`. Страница, которую не удалось прочитать, не списывается. `LeafletPageResult` — это `{ page, readable, matches, unmatchedCount }`.

**Ограничения и ошибки**

| Код | Статус | Когда |
|-----|--------|-------|
| `PAGE_CAP` | `409` | Больше 10 страниц в одной газетке (проверяется до списания лимита, поэтому страница не списывается) |
| `LEAFLET_LIMIT` | `403` | Месячный лимит страниц исчерпан: Free 20 / Pro 200 / Business 500 (`LEAFLET_PAGES_FREE`/`PRO`/`BUSINESS`), отдельно от AI-лимита. Маршрут PDF отказывает сразу. На пользователей из `ADMIN_EMAILS` лимит не распространяется |
| `PDF_TOO_LARGE` | `413` | PDF больше 10 МБ в сыром виде |
| `ENCRYPTED_ACCOUNT` | `403` | Аккаунт с `encryptionTier >= 2` — обычную цену посчитать невозможно |
| `EMPTY_BASKET` | `422` | У аккаунта ещё нет обычной корзины (сначала нужно отсканировать чеки) |

### Админские маршруты

JWT + `AdminGuard`. Админские газетки не привязаны к аккаунту (`accountId: null`).

| Метод | Путь | Назначение |
|-------|------|------------|
| `POST` | `/admin/leaflets` | Загрузка multipart, поле `files`: изображения PNG/JPEG/WebP или ровно один PDF, до `LEAFLET_ADMIN_MAX_PAGES` (60) страниц и `LEAFLET_ADMIN_MAX_MB` (50) МБ (`413 LEAFLET_TOO_LARGE`) → `202` `{ id }`; распознаётся в фоне |
| `GET` | `/admin/leaflets` | Список (`AdminLeafletSummary[]`) |
| `GET` | `/admin/leaflets/stats` | Использование личных газеток и общих пушей без учёта `ADMIN_EMAILS`; параметр `days` (1–365, по умолчанию 30) |
| `GET` | `/admin/leaflets/:id` | Газетка с позициями (`AdminLeafletDetail`) |
| `GET` | `/admin/leaflets/:id/recipients` | Сколько пользователей получит пуш: `{ users }` |
| `PATCH` | `/admin/leaflets/:id` | `{ chain?, validFrom?, validTo? }` (`YYYY-MM-DD`, допускается null). `400 INVALID_CHAIN` |
| `PATCH` | `/admin/leaflets/:id/items/:itemId` | `{ name?, canonicalName?, promoPrice?, regularPrice?, condition? }` |
| `DELETE` | `/admin/leaflets/:id/items/:itemId` | Удалить позицию. `204` |
| `POST` | `/admin/leaflets/:id/publish` | Опубликовать: записывает строки общих акций, которые сразу считаются подтверждёнными → `AdminLeafletDetail` + `promosWritten` |
| `POST` | `/admin/leaflets/:id/unpublish` | Отозвать акции газетки. `409 NOT_PUBLISHED` |

Опубликованная газетка доступна только для чтения (`409 LEAFLET_PUBLISHED`): снимите с публикации, отредактируйте и опубликуйте снова. Публикация газетки, которая ещё распознаётся, даёт `409 LEAFLET_READING`. Для публикации нужны сеть, обе даты (срок не истёк) и хотя бы одна позиция, иначе `400` (`CHAIN_REQUIRED`, `VALIDITY_REQUIRED`, `VALIDITY_INVALID`, `VALIDITY_ENDED`, `NO_ITEMS`).

**Общие акции.** Работают за флагом `COMMUNITY_PROMOS_ENABLED` (по умолчанию **выключен**): пока он выключен, ничего не собирается, не подтверждается и не рассылается. Акция подтверждается, когда её прислали `COMMUNITY_PROMO_K` (по умолчанию 3) разных участников, из них не меньше `COMMUNITY_PROMO_MIN_TRUSTED` (по умолчанию 2) доверенных; строки админа подтверждают акцию сами по себе. Ежедневный крон (09:00) рассылает действующие сегодня акции пользователям с включённым `notifyLeafletPromos`, которые покупали в этой сети за последние 90 дней, — не больше одного пуша в день на пользователя.

### Пересканирование для общей карты цен (админ)

Относится к общей карте цен (`docs/wiki/features/community-prices.md`), обслуживается `modules/ai/receipt-rescan.admin.controller.ts`. JWT + `AdminGuard`.

| Метод | Путь | Назначение |
|-------|------|------------|
| `POST` | `/admin/community-prices/rescan` | Запустить фоновое повторное распознавание сохранённых за последние 14 дней фото чеков пользователей, давших согласие, чтобы они попали в общую карту: `{ "emails"?: string[] (до 50), "dryRun"?: boolean }` → `{ started, alreadyRunning?, candidates }`. Два запуска одновременно не допускаются |
| `GET` | `/admin/community-prices/rescan` | Отчёт о последнем запуске: `{ startedAt, finishedAt, dryRun, candidates, outcomes, perUser }` или `null` |

---

## Чеки по e-mail

Пересылка электронных чеков по почте: у каждого пользователя свой личный адрес (`<token>@in.ai-budget.pl`), каждое пересланное письмо становится элементом **на подтверждении**, и ничего не сохраняется, пока пользователь не подтвердит его в приложении. См. `docs/wiki/features/inbound-e-receipts.md`; эксплуатация — `docs/ops/inbound-mail.md`.

**Выключено флагом.** Пока `INBOUND_MAIL_ENABLED` не равен ровно `true`, все маршруты ниже отвечают `404` (`InboundMailEnabledGuard`), а приложение скрывает функцию.

### Пользовательские маршруты

`Authorization: Bearer <token>` + `X-Account-Id`. Запись для зрителей закрыта (`ViewerBlockGuard`). Адрес принадлежит пользователю; чеки фильтруются по пользователю И аккаунту, при промахе — `404`.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/inbound-mail/address` | Адрес вызывающего или `null`: `{ address, targetAccountId, enabled, pendingVerification?: { code, receivedAt } }` |
| `POST` | `/inbound-mail/address` | Создать адрес с текущим аккаунтом в качестве целевого (только владелец/редактор) |
| `PATCH` | `/inbound-mail/address` | Сменить целевой аккаунт: `{ "targetAccountId": "uuid" }` (нужна роль владельца/редактора в нём) |
| `POST` | `/inbound-mail/address/rotate` | Выдать новый токен; старый перестаёт работать сразу |
| `DELETE` | `/inbound-mail/address` | Отключить адрес. `204` |
| `GET` | `/inbound-receipts` | Входящие; параметр `status` = `pending` (по умолчанию) или `handled` (`duplicate`, `not_a_receipt`, `quota_exceeded`, `unsupported`, `failed`). До 200 элементов |
| `GET` | `/inbound-receipts/count` | `{ pending }` |
| `GET` | `/inbound-receipts/:id` | Подробности: поля списка плюс `extraction`, `possibleDuplicate` (пересчитывается при чтении), `hasDocument`, `documentMimeType`, `expenseId`, `senderVerified` |
| `GET` | `/inbound-receipts/:id/document` | Байты сохранённого документа (inline, `no-store`, CSP с песочницей). `410`, если документ больше не хранится |
| `POST` | `/inbound-receipts/:id/confirm` | `{ "expenseId": "<id или clientId>" }` — привязать расход, созданный приложением из этого элемента. `204`. `409`, если элемент не на подтверждении или расход уже привязан к другому чеку |
| `POST` | `/inbound-receipts/:id/dismiss` | Отклонить; документ удаляется. `204` |
| `POST` | `/inbound-receipts/:id/retry` | Повторить обработку элемента в `quota_exceeded` или `failed`; списывается как одно сканирование чека (`AiUsageGuard`) → подробности. `409` в любом другом статусе, `410`, если документ больше не хранится |

Шифрование уровня 2 не поддерживается: создание адреса или перенаправление на такой аккаунт даёт `400 E2EE_UNSUPPORTED`.

### Внутренние маршруты (только для SMTP-контейнера)

`/api/v1/internal/inbound-mail/*` — без JWT. `InternalSecretGuard` требует заголовок `X-Inbound-Secret` (`INBOUND_MAIL_SHARED_SECRET`, не короче 32 символов), TCP-адрес собеседника внутри `INBOUND_MAIL_INTERNAL_CIDR` и отсутствие `X-Forwarded-For`/`X-Real-IP`. Публичный vhost nginx отвечает `404` на этот префикс.

| Метод | Путь | Назначение |
|-------|------|------------|
| `POST` | `/internal/inbound-mail/rcpt` | `{ token, remoteIp }` → `{ result: "accept" \| "unknown" \| "limited" }` |
| `POST` | `/internal/inbound-mail/messages` | Передать одно разобранное письмо (`InboundMailHandoffPayload`) → `202` `{ id }`. `409` — уже сохранено, `422` — записано как unsupported, `429` — лимит адреса (20 в час, 60 в сутки), `503` — Redis недоступен, `404` — неизвестный токен или флаг выключен |

---

## Почта

Публичная отписка от онбординговых писем без аутентификации; ограничение — 20 запросов в минуту. Вариант для писем поддержки описан в разделе [Поддержка](#поддержка-написать-разработчику).

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` / `POST` | `/mail/unsubscribe?u=<userId>&t=<token>` | HMAC-токен; выставляет `User.onboardingEmailsEnabled = false`. `GET` отдаёт HTML-страницу (ссылка из письма), `POST` — отписка в один клик по RFC 8058 → `{ "ok": true }`. Ответ одинаков для верного и неверного токена |

---

## Администрирование

Каждый маршрут ниже требует JWT + `AdminGuard` (e-mail вызывающего должен быть в `ADMIN_EMAILS`); используется админ-панелью на Next.js. См. `docs/wiki/admin-dashboard.md` и `docs/wiki/features/admin-revenue-metrics.md`.

| Метод | Путь | Назначение |
|-------|------|------------|
| `GET` | `/admin/dashboard` | KPI-карточки, графики, начальные данные живой ленты; `startDate`, `endDate` |
| `GET` | `/admin/metrics/investor` | Метрики для инвесторов (MRR, отток, когорты; кэш в Redis): `months` (1–24, по умолчанию 6), `weeks` (1–26, по умолчанию 12), `activationDays` (1–30, по умолчанию 3) |
| `GET` | `/admin/metrics/activation` | Активация по недельным когортам регистрации: `weeks` (4–104, по умолчанию 26), `includeInternal`; кэш на 10 минут |
| `GET` | `/admin/groups/metrics` | Использование общих групп: `days` (1–365, по умолчанию 30) |
| `GET` | `/admin/chat-feedback` | Оценки ответов AI-чата: `days` (1–365, по умолчанию 30) → `{ days, totals, byTool, byReason, recent }`, `recent` — до 50 последних отрицательных |
| `GET` | `/admin/users` | Пользователи с пагинацией (`page`, `limit` (по умолчанию 20, максимум 100), `search`, `tier`, `billing`, `isActive`, `sortBy` = `name`/`email`/`createdAt`/`lastSyncAt`, `order`) |
| `GET` | `/admin/users/:id` | Карточка пользователя |
| `PATCH` | `/admin/users/:id` | Обновить пользователя: `{ isActive?, language? }` |
| `PATCH` | `/admin/users/:id/subscription` | Сменить тариф: `{ tier }` (подарок — без Stripe id) |
| `PATCH` | `/admin/users/:id/ai-limit` | Задать индивидуальный месячный лимит AI: `{ customAiLimit }`, `null` — по тарифу |
| `DELETE` | `/admin/users/:id` | Деактивировать; `?permanent=true` удаляет окончательно. Свой собственный аккаунт нельзя (`400`) |
| `POST` | `/admin/notifications/push` | Push указанным пользователям: `{ userIds, title, body }` |
| `POST` | `/admin/notifications/email` | E-mail указанным пользователям: `{ userIds, subject, html }` |
| `POST` | `/admin/notifications/broadcast` | Push/e-mail отфильтрованной аудитории: `{ type, title?, subject?, body, html?, filters: { tier, isActive, language, activeWithinDays } }` |
| `GET` | `/admin/notifications/history` | История доставки: `page`, `limit`, `userId` |
| `POST` | `/admin/notifications/schedule` | Запланировать уведомление |
| `GET` | `/admin/notifications/scheduled` | Запланированные уведомления |
| `DELETE` | `/admin/notifications/scheduled/:id` | Отменить запланированное уведомление |
| `GET` | `/admin/analytics/overview` | Обзор аналитики |
| `GET` | `/admin/analytics/ai-usage` | Тренды использования и стоимости AI: `startDate`, `endDate` |
| `GET` | `/admin/analytics/subscriptions` | Статистика подписок |
| `GET` | `/admin/analytics/acquisition` | Разбивка привлечения по источникам: `days` (1–365, по умолчанию 30) |
| `GET` | `/admin/telemetry/funnel?days=30` | Воронка телеметрии (`flows`, `screens`, `lastScreens`): `days` (1–90, по умолчанию 30), `includeInternal`, `formFactor`, `platform` |
| `GET` | `/admin/audit-log` | Журнал действий администраторов: `page`, `limit`, `action`, `adminId`, `targetType` |
| `GET` / `PATCH` | `/admin/config` | Настройки времени выполнения; `PATCH` принимает `{ key, value }` |
| `GET` | `/admin/system/health` | Состояние системы |
| `GET` | `/admin/referrals/stats` | Статистика рефералов |
| `GET` | `/admin/referrals` | Список рефералов: `status`, `page`, `limit` |
| `GET` / `POST` | `/admin/app-versions` | Список / публикация версий приложения (`platform`, `latestVersion`, `minSupportedVersion`, `releaseNotes`, `storeUrl`, `publishedAt`) |
| `PATCH` / `DELETE` | `/admin/app-versions/:id` | Изменить / удалить релиз |

События в реальном времени приходят через Socket.io namespace `/admin`: `admin:stats` (каждые 30 секунд), `admin:new-user`, `admin:ai-request`, `admin:subscription-change`, `admin:error`, `admin:support-message`, `admin:support-unread`. Клиент передаёт JWT в `handshake.auth.token`; всех, кого нет в `ADMIN_EMAILS`, сервер отключает.

## Ответы с ошибками

### Формат ошибки

```json
{
  "statusCode": 400,
  "message": ["amount must be a positive number"],
  "error": "Bad Request"
}
```

`message` — массив строк, если тело не прошло валидацию, иначе строка. Неизвестное поле в теле — тоже ошибка валидации. Многие отказы содержат ещё и стабильный `code`, на который можно опираться, например `{ "code": "GROUP_ARCHIVED", "message": "..." }`; коды указаны у своих маршрутов. У публичного API и OAuth свои форматы (см. [Публичный API и OAuth](#публичный-api-и-oauth)).

### Коды статусов

| Код | Описание |
|-----|----------|
| `400` | Bad Request — неверные входные данные |
| `401` | Unauthorized — неверный или истёкший токен |
| `403` | Forbidden — недостаточно прав или неверная роль аккаунта |
| `404` | Not Found — ресурс не найден |
| `409` | Conflict — запрос противоречит текущему состоянию (дубликат, используется, уже изменено) |
| `410` | Gone — код или документ больше недоступен |
| `413` | Payload Too Large — файл больше допустимого |
| `422` | Unprocessable Entity — запрос корректен, но выполнить его нельзя |
| `429` | Too Many Requests — превышен лимит запросов |
| `500` | Internal Server Error — внутренняя ошибка сервера |
| `503` | Service Unavailable — недоступна база, Redis или внешний провайдер |

### Лимиты запросов

Единого лимита на весь API нет. Если у маршрута есть свой лимит, он указан в его разделе; остальное ограничивает прокси.

- Вход: 10 попыток на e-mail и 50 на IP-адрес за 15 минут, счётчик в Redis. См. `docs/wiki/auth.md`.
- Маршруты AI: месячный лимит тарифа (`AiUsageGuard`), а не поминутный.
- Всё на `api.ai-budget.pl`: nginx пропускает 30 запросов в секунду с одного IP-адреса со всплеском до 60. См. `docs/ops/api-rate-limit.md`.
