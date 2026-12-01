---
id: utility-bill-unit-cost-tracking
title: 'Utility bills: track kWh, m3 and tariff, see unit price over time'
status: building
priority: P3
created_at: 2026-11-26
jira_ticket:
orchestration_run: 48772dee-4714-4a5c-aa3e-8c04983e4202
---

# Utility bills: track kWh, m3 and tariff, see unit price over time

## User story
As a household budgeter, I want to record consumption (kWh, m3 of water or gas) with each utility bill, so that I can tell whether a higher bill comes from using more or from a price rise.

## Value hypothesis
Utilities are among the largest and most volatile monthly costs, and a bill going up 30% is only actionable if the user knows why. The app already does this for cars (fuel litres, price per litre, consumption trend) and for groceries (price history), but the home has nothing. The pattern, a typed side-record on an expense plus a trend chart, is proven in the vehicle log.

## Sketch
- A utility field set on the expense screen for utility categories (electricity, gas, water, heating): consumption amount and unit.
- Derived unit price (cost / consumption) saved per expense.
- A "Home" screen with a chart per utility: consumption by month and unit price by month, year-over-year when 12+ months exist.
- Receipt and PDF scans prefill consumption when the bill states it, as the fuel scan prefills litres.
- A nudge when the unit price rose more than 10% versus the 3-month average.

## Open questions
- Seasonal heating makes month-to-month noise; year-over-year is the honest comparison.
- Multi-property users need a property label, as vehicles and pets have.
- Is OCR reliable on utility PDFs across locales?

## Cost estimate
About 1.5-2 weeks, reusing the vehicle fuel-log structure.
