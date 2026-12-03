---
id: subscription-cancel-guide-links
title: 'One-tap "how to cancel" link for a tracked subscription'
status: building
priority: P3
created_at: 2026-12-03
jira_ticket:
orchestration_run: 5f9860c6-7877-4617-9c53-507a4d4b1283
---

# One-tap "how to cancel" link for a tracked subscription

## User story
As a user who found a subscription I no longer use in the subscription manager, I want a direct link to where it can be cancelled, so that I actually cancel it instead of putting it off.

## Value hypothesis
The manager already finds, tracks and reminds about recurring charges, but the moment of decision ends in the app: the user then has to search how to cancel Netflix, a gym or a phone plan. Closing that gap converts awareness into savings, which can then be reported ("you cancelled 2 subscriptions, saving 48 zl a month").

## Sketch
- A small curated catalog (30-50 popular services for the supported markets) mapping merchant-name patterns to a cancel/manage URL, shipped as static JSON like the pricing data, not an LLM lookup.
- On a subscription's detail screen and in the pre-renewal push: a "Cancel or manage" button opens the URL; unknown services fall back to a web search for how to cancel.
- After the user returns, ask "Did you cancel?" and mark the subscription cancelled, feeding a "saved per month" counter.
- Catalog entries carry a last-verified date; a weekly lint flags stale ones.

## Open questions
- Who maintains the catalog and how often do cancel URLs change?
- Legal/brand wording: link only to the service's own page, no affiliate links or endorsement.
- Is a curated list better than just opening a search for the merchant?

## Cost estimate
About 3-4 days plus catalog curation: static data file, a button on the detail screen and push, a verification script, locale strings.
