# Insurance policy tracker — plan

Idea: `docs/product-ideas/insurance-policy-tracker.md`. Contract: `docs/contracts/insurance-policy-tracker.md`.

## Decisions
- **Extend the subscription manager**, no new entity: a policy is a `UserSubscription` with a non-null `policyType`.
  Premium booking, the expense link (`Expense.userSubscriptionId`), calendar, forecast and bills checklist come for free.
- v1: premiums, renewal dates, yearly total, share of income, reminders 30 and 7 days ahead.
- Deferred: claim log; a document on the policy itself (today: attach to the booked premium expense).
- Tier 2: policy fields are stored like other subscription fields (plaintext). Known gap.

## Checklist
- [x] shared-types: policy fields on `UserSubscription`, `InsuranceSummary`
- [x] Prisma columns + migration
- [x] API: DTO, service, `GET /user-subscriptions/insurance-summary`
- [x] API: renewal reminder cron + 11-locale push copy
- [x] API tests
- [x] Mobile: api/store, policies screen, policy fields in new/detail forms, route header, entry points
- [x] Mobile: overlap / cancelled-savings ignore policies
- [x] i18n (11 locales)
- [x] Typecheck + tests
- [x] Idea status, user docs, wiki, issue, commit (finish-aba-task)
