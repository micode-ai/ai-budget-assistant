---
id: amount-field-inline-calculator
title: 'Type a sum like 12.50+3.20*2 straight into the amount field'
status: building
priority: P2
created_at: 2026-11-26
jira_ticket:
orchestration_run: 93429881-15a8-4f5a-afa0-aee988abd122
---

# Type a sum like 12.50+3.20*2 straight into the amount field

## User story
As a user logging a purchase by hand, I want to type a small calculation into the amount field, so that I do not have to open a calculator app and copy the result back.

## Value hypothesis
Paying for several things in one go, adding a tip, or splitting a bill by hand is common. Today the user leaves the app, computes, and returns. Manual entry is the weakest capture path, so removing friction there directly raises logging consistency, and streaks and tracking-gap reminders depend on that.

## Sketch
- The amount input on the expense and income create and edit forms accepts `+ - * /` and parentheses, with `,` or `.` as decimal separator according to locale.
- A live preview of the result appears under the field, and the stored value is the evaluated number rounded to the currency's minor units.
- Evaluate with a tiny safe parser, never `eval`. Reject anything but digits, operators and brackets.
- An invalid expression keeps the Save button disabled with a short hint.
- The same input component is reused by the transfer, debt and goal forms.

## Open questions
- Is there one shared amount input component, or several copies? That decides whether this is a day or a week.
- Does the numeric keyboard on iOS expose operator keys? It may need a small operator row above the keyboard.
- Should the original expression be kept in the note for audit? Probably not at first.

## Cost estimate
About 2 to 3 days: a pure parser in shared-utils with tests, an input wrapper, and wiring into the forms (phone and desktop).
