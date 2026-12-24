---
id: insurance-claim-log
title: 'Log insurance claims and policy documents on a policy'
status: building
priority: P3
created_at: 2026-12-24
jira_ticket:
orchestration_run: 3327ce9d-6708-4af8-b398-73350d4e02df
---

# Log insurance claims and policy documents on a policy

## User story
As a policy holder, I want to keep the policy document and my claims on the policy itself, so that I can find them when something happens and see whether the insurance paid off.

## Value hypothesis
The policy view (ABA-1005) shows cost and renewal dates only; no claim log and no document on the policy are listed as known gaps. The moment of a claim is when the user most needs the policy number and PDF.

## Sketch
- Attach the policy PDF or photo to the policy, reusing expense document storage.
- Add a claim: date, short note, amount claimed, status (sent, paid, rejected).
- A paid claim can link to the income that received it.
- The policy shows premiums paid against claims received.

## Open questions
- Will people log claims often enough to justify it, or is the document attachment alone enough?
- Claim notes can hold health data: how should they behave on encrypted and shared accounts?

## Cost estimate
About 1 day for documents only, about 4 days with the claim log.
