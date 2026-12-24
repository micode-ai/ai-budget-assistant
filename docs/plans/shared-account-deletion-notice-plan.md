# Plan: tell members when a shared account is deleted or restored

Idea: `docs/product-ideas/shared-account-deletion-notice.md`. Contract: `docs/contracts/shared-account-deletion-notice.md`.
Run log: `docs/plans/9ffe3207-f1f3-4c47-86ee-87665ea5bd0a.md`.

## Decisions
- Non-owners get no export during the window: no new way to read a deleted account. The notice says to ask the owner.
- `AccountContextGuard` refuses a deleted account (reads and writes), fixed together with this.
- Notices are account mail and system push: no preference switch, no unsubscribe.

## Tasks
- [x] API: guard refuses deleted accounts, header-less fallback to a live one
- [x] API: push + e-mail on delete and restore (11 languages)
- [x] API: `GET /accounts/removed` for members
- [x] API: no expense move into a deleted account
- [x] Mobile: confirmation says how many members will be told
- [x] Mobile: move a member off the deleted account and explain
- [x] Mobile: push tap reloads accounts
- [x] i18n (11 locales), tests, typecheck
- [x] Review, wiki, user docs, issue, idea status
