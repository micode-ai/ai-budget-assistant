#!/usr/bin/env bash
# Weekly growth digest (ABA-740). Runs ON THE VPS, piped over SSH by
# .github/workflows/growth-digest.yml (`ssh … 'bash -s' < scripts/growth-digest.sh`),
# the same way infra-check.sh runs. Prints a short plain-text report on stdout.
#
# Read-only: SELECTs only, inside a READ ONLY transaction.
# Internal accounts (ADMIN_EMAILS from the env file) are left out of every figure,
# the same rule as the admin Activation and Telemetry pages; an unset list excludes nobody.
#
# Env (all optional):
#   PG_CONTAINER (budget-db-prod), PG_USER (postgres), PG_DB (ai_budget)
#   ENV_FILE     (/opt/ai-budget/.env.production)
set -euo pipefail

PG_CONTAINER="${PG_CONTAINER:-budget-db-prod}"
PG_USER="${PG_USER:-postgres}"
PG_DB="${PG_DB:-ai_budget}"
ENV_FILE="${ENV_FILE:-/opt/ai-budget/.env.production}"

INTERNAL=""
if [ -r "$ENV_FILE" ]; then
  # Value only, quotes and spaces stripped, lower-cased; never echoed — it is a list of addresses.
  INTERNAL=$(grep -E '^ADMIN_EMAILS=' "$ENV_FILE" | tail -1 | cut -d= -f2- | tr -d "\"' " | tr '[:upper:]' '[:lower:]')
fi

docker exec -i "$PG_CONTAINER" psql -U "$PG_USER" -d "$PG_DB" -v ON_ERROR_STOP=1 -q -At \
  -v internal="$INTERNAL" <<'SQL'
BEGIN TRANSACTION READ ONLY;

SELECT '== Signups (last 7 days | previous 7) ==';
WITH real_users AS (SELECT * FROM users WHERE NOT (lower(email) = ANY (string_to_array(:'internal', ','))))
SELECT count(*) FILTER (WHERE created_at >= now() - interval '7 days') || ' | ' ||
       count(*) FILTER (WHERE created_at >= now() - interval '14 days' AND created_at < now() - interval '7 days')
FROM real_users;

SELECT '== Signups by source, last 7 days ==';
WITH real_users AS (SELECT * FROM users WHERE NOT (lower(email) = ANY (string_to_array(:'internal', ','))))
SELECT coalesce(acquisition_source, '(none)') || ': ' || count(*)
FROM real_users WHERE created_at >= now() - interval '7 days'
GROUP BY coalesce(acquisition_source, '(none)') ORDER BY count(*) DESC, 1;

SELECT '== E-mail not confirmed, of last 7 days signups ==';
WITH real_users AS (SELECT * FROM users WHERE NOT (lower(email) = ANY (string_to_array(:'internal', ','))))
SELECT count(*) FILTER (WHERE NOT is_verified) || ' of ' || count(*)
FROM real_users WHERE created_at >= now() - interval '7 days';

-- Only rows with a Stripe subscription: a tier granted by an admin is not a customer.
SELECT '== Subscriptions (Stripe) ==';
WITH real_users AS (SELECT * FROM users WHERE NOT (lower(email) = ANY (string_to_array(:'internal', ','))))
SELECT 'paying ' || count(*) FILTER (WHERE s.status = 'active')
    || ' | in trial ' || count(*) FILTER (WHERE s.status = 'trialing')
    || ' | payment failed ' || count(*) FILTER (WHERE s.status = 'past_due')
    || E'\ntrials started in 7 days ' || count(*) FILTER (WHERE s.trial_start >= now() - interval '7 days')
FROM subscriptions s JOIN real_users u ON u.id = s.user_id
WHERE s.tier <> 'free' AND s.stripe_subscription_id IS NOT NULL;

SELECT '== Activation, cohort that signed up 8-14 days ago ==';
WITH real_users AS (SELECT * FROM users WHERE NOT (lower(email) = ANY (string_to_array(:'internal', ',')))),
first_tx AS (
  SELECT user_id, min(created_at) AS at FROM (
    SELECT user_id, created_at FROM expenses WHERE NOT is_deleted
    UNION ALL
    SELECT user_id, created_at FROM incomes WHERE NOT is_deleted
  ) t GROUP BY user_id)
SELECT 'signups ' || count(*)
    || ' | in 24h ' || count(*) FILTER (WHERE f.at < u.created_at + interval '1 day')
    || ' | in 7d '  || count(*) FILTER (WHERE f.at < u.created_at + interval '7 days')
    || ' | rate 7d ' || coalesce(round(100.0 * count(*) FILTER (WHERE f.at < u.created_at + interval '7 days') / nullif(count(*), 0)) || '%', '-')
FROM real_users u LEFT JOIN first_tx f ON f.user_id = u.id
WHERE u.created_at >= now() - interval '14 days' AND u.created_at < now() - interval '7 days';

-- last_sync_at keeps only the LATEST activity, so the second figure is not last week's active users:
-- it is the users seen then and not since. Labelled as such, or it reads as growth (ABA-1077).
SELECT '== Users by last activity ==';
WITH real_users AS (SELECT * FROM users WHERE NOT (lower(email) = ANY (string_to_array(:'internal', ','))))
SELECT 'active in the last 7 days ' || count(*) FILTER (WHERE last_sync_at >= now() - interval '7 days') ||
       E'\ngone quiet (last seen 8-14 days ago) ' || count(*) FILTER (WHERE last_sync_at >= now() - interval '14 days' AND last_sync_at < now() - interval '7 days')
FROM real_users;

-- Imported rows are counted apart from the rest: one bank-statement or competitor-app import
-- writes thousands of rows at once and swamped the total (4079 | 161 on 2026-11-24 was one week
-- with an import followed by an ordinary one). "imported" = the import paths' own markers.
SELECT '== Transactions (last 7 days | previous 7) ==';
WITH real_users AS (SELECT * FROM users WHERE NOT (lower(email) = ANY (string_to_array(:'internal', ',')))),
t AS (
  SELECT user_id, created_at, (source = 'import' OR import_batch_id IS NOT NULL OR external_ref IS NOT NULL) AS imported
  FROM expenses WHERE NOT is_deleted AND created_at >= now() - interval '14 days'
  UNION ALL
  SELECT user_id, created_at, (source = 'import' OR import_batch_id IS NOT NULL OR external_ref IS NOT NULL)
  FROM incomes WHERE NOT is_deleted AND created_at >= now() - interval '14 days'
)
SELECT 'logged (not imported) ' ||
       count(*) FILTER (WHERE NOT t.imported AND t.created_at >= now() - interval '7 days') || ' | ' ||
       count(*) FILTER (WHERE NOT t.imported AND t.created_at < now() - interval '7 days')
    || E'\nimported ' ||
       count(*) FILTER (WHERE t.imported AND t.created_at >= now() - interval '7 days') || ' | ' ||
       count(*) FILTER (WHERE t.imported AND t.created_at < now() - interval '7 days')
    || E'\nusers who imported ' ||
       count(DISTINCT t.user_id) FILTER (WHERE t.imported AND t.created_at >= now() - interval '7 days') || ' | ' ||
       count(DISTINCT t.user_id) FILTER (WHERE t.imported AND t.created_at < now() - interval '7 days')
FROM t JOIN real_users u ON u.id = t.user_id;

SELECT '== Onboarding e-mail opt-outs (total) ==';
WITH real_users AS (SELECT * FROM users WHERE NOT (lower(email) = ANY (string_to_array(:'internal', ','))))
SELECT count(*) FROM real_users WHERE NOT onboarding_emails_enabled;

COMMIT;
SQL
