# AI Budget Assistant

AI-powered personal finance management application with voice input, receipt scanning, and intelligent expense categorization.

## Overview

AI Budget Assistant is a cross-platform application (Android, iOS and web) that helps users track expenses, manage budgets, and gain insights into their spending habits using artificial intelligence.

### Key Features

**Recording money**

- **Expense Tracking** - Manual entry, voice input, and receipt scanning
- **Income Tracking** - Income with categories and multi-currency support
- **Expense Items** - Itemized receipts with line items (quantity, unit price) and discounts
- **AI-Powered Categorization** - Automatic categories for new expenses, and a learned rule per merchant
- **Bank Import** - Statements as CSV, spreadsheet or PDF, and Wise; on Android also bank notifications
- **Expense Splits** - One expense across several categories with amounts and percentages
- **Tags** - Color-coded labels for expenses and incomes, with AI suggestions
- **Projects** - Group expenses and incomes with a budget, dates, and analytics

**Planning**

- **Budget Management** - Budgets with threshold alerts
- **Savings Goals** - Goals with a contribution log and an AI plan
- **Utilities, Subscriptions, Loans, Debts and Payment Plans** - Recurring and long-term obligations in one place
- **Wallet & Currency Exchange** - Multi-currency balances and exchange rate tracking
- **Smart Shopping List** - Shared lists with restock and price suggestions from your own receipts

**Understanding money**

- **Analytics** - Spending trends and breakdowns by category, tag, and project
- **Interactive Charts** - Drill-down from year to individual transactions
- **Dashboard Widgets** - Net profit chart (3, 6 or 12 months), net capital across wallet currencies, and a calendar with income and expense marks
- **Smart Insights** - Spending anomaly detection and budget exhaustion predictions
- **AI Insights** - Insight cards with recommendations (Pro)
- **Spending Story** - AI-written summary of a financial period (Pro)
- **AI Chat Assistant** - Answers about your finances and actions by natural language commands
- **Investment Portfolio** - Stocks, ETFs, crypto, bonds, and commodities with prices from Twelve Data, buy/sell records, and comparison with SPY, QQQ, DIA, and IWM
- **Export & Reports** - PDF/Excel/CSV reports, monthly digests, account backups, and weekly or monthly reports by e-mail

**Together**

- **Accounts** - Personal, business, shared, investment, and trip accounts with roles (owner/editor/viewer) and invitations
- **Expense Groups and Receipt Split** - Share costs with people who do not have the app, through a guest link
- **Telegram, WhatsApp, and Slack Bots** - Text, voice, receipt photos, AI chat, and quick commands in a messenger

**Platform**

- **Home Screen Widgets** - Android widgets with today's spending, the week, and budgets, and a widget with quick-add buttons ([details](./WIDGETS.md))
- **Push Notifications** - Budget alerts, anomalies, and reminders (Expo Push)
- **Gamification** - Achievements, daily streaks, and XP levels
- **AI Model Selection** - Fast (`gpt-6-luna`, ×0.75 cost), Balanced (`gpt-6-luna`, ×1), or Quality (`gpt-6-sol`, ×1.5) for the chat, categorization, goal plans, and insights
- **Subscription Tiers** - Free, Pro, and Business with their own AI usage limits; the model choice changes how fast the limit is used
- **End-to-End Encryption** - Optional encryption of text fields on the device; read its [limits](./ENCRYPTION.md#current-limitations) first
- **Offline-First** - On Android and iOS records are saved on the device and sent when the connection is back; AI features and the web version need the internet
- **Public API and MCP Connector** - Access for developers and AI assistants with the user's consent
- **Admin Dashboard** - System statistics, subscriptions, AI usage per user, and a communications center with delivery history

The full list of user-facing features is `apps/mobile/src/features/catalog/featureRegistry.ts`; how each one works is described in the [project wiki](../wiki/index.md).

## Tech Stack

| Layer | Technology |
|-------|------------|
| Mobile | React Native 0.81 / Expo 54 (iOS, Android, web) |
| Admin Dashboard | Next.js 16 / React 19 |
| State Management | Zustand |
| Local Database | SQLite + Drizzle ORM (Android and iOS) |
| Backend | NestJS 10 |
| Database | PostgreSQL + Prisma |
| Cache | Redis |
| Authentication | JWT + Passport |
| AI/ML | OpenAI (`gpt-6-luna` / `gpt-6-sol`, `gpt-transcribe` for voice) |
| Market Data | Twelve Data API |
| Charts | react-native-gifted-charts |
| Widgets | react-native-android-widget |
| Build System | Turborepo |
| Package Manager | npm |

## Project Structure

```
ai-budget-assistant/
├── apps/
│   ├── api/                 # NestJS backend
│   │   ├── prisma/          # Database schema and migrations
│   │   └── src/
│   │       └── modules/     # Feature modules
│   ├── mobile/              # Expo React Native app (Android, iOS, web)
│   │   ├── app/             # Screens (Expo Router)
│   │   ├── android/         # Native Android project
│   │   └── src/
│   │       ├── components/  # UI components, one folder per area
│   │       ├── db/          # SQLite schema and repositories
│   │       ├── features/    # Feature logic and hooks
│   │       ├── help/        # In-app help (generated from user_docs/)
│   │       ├── i18n/        # Translations
│   │       ├── services/    # API client, sync, encryption
│   │       ├── stores/      # Zustand stores
│   │       └── widgets/     # Android home screen widgets
│   ├── admin/               # Next.js admin dashboard
│   └── inbound-mail/        # SMTP receiver for e-receipts
├── packages/
│   ├── shared-types/        # TypeScript definitions
│   └── shared-utils/        # Validation & utilities
├── docker/                  # Dockerfiles and nginx snippets
├── scripts/                 # Deploy, backup and maintenance scripts
├── user_docs/               # Source of the help center
└── docs/                    # Documentation
```

## Documentation

- [Architecture](./ARCHITECTURE.md) - System design and data flow
- [API Reference](./API.md) - Backend API endpoints
- [Setup Guide](./SETUP.md) - Installation, configuration, and deployment
- [Encryption](./ENCRYPTION.md) - What end-to-end encryption protects and what it does not
- [Widgets](./WIDGETS.md) - Android home screen widgets
- [Project wiki](../wiki/index.md) - One page per feature, with the rules that must not break
- `docs/ops/` - Operations runbooks

## Quick Start

Create the environment files and the database first: [Setup Guide](./SETUP.md).

```bash
# Install dependencies
npm install

# Start development
npm run dev

# Build for production
npm run build
```

## Requirements

- Node.js >= 20.0.0
- npm >= 10.0.0
- PostgreSQL 14+
- Redis 6.2+
- OpenAI API key

## License

Proprietary, all rights reserved. See [LICENSE](../../LICENSE).
