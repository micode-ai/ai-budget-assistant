---
id: bulk-paste-import-expenses
title: 'Paste transactions from a spreadsheet instead of one-by-one entry'
status: exploring
priority: P2
created_at: 2026-09-23
jira_ticket:
---

# Paste transactions from a spreadsheet instead of one-by-one entry

## User story
As a user who tracks cash spending in a personal spreadsheet, or who banks with an institution that isn't in the supported-banks list and offers no clean file export, I want to copy a block of rows from Excel or Google Sheets and paste them straight into the app, so that I don't have to either export/reformat a file to satisfy the import flow or type each transaction in by hand.

## Value hypothesis
The import pipeline is already excellent for the "I have a bank export file" case — 11 bank-specific parsers, a universal column-mapping fallback, and an AI-inferred mapping for anything unrecognised (ABA-390). But there's a real, common gap it doesn't cover: someone who has NO file at all, only a personal ledger they've kept by hand (a spreadsheet of cash purchases, or a handful of rows they copied from an online banking portal with no export button). Today their only path is typing every row into the manual expense form one at a time. The AI-universal-statement-import machinery already does the hard part — column inference, categorisation hints, dedup — for uploaded *files*; a paste box is the same input, just typed instead of dropped, and can be routed through the exact same preview/dedup/commit pipeline server-side, unchanged.

## Sketch
- Add a "Paste transactions" option alongside "Upload file" on the Import hub (`app/settings/import/index.tsx`).
- A multiline text field accepts tab- or comma-separated rows (as copied straight out of a spreadsheet, which preserves tabs) or a simple `date, description, amount` line format.
- Client-side, the pasted text is turned into an in-memory CSV buffer and POSTed to the **existing** `POST /import/bank/preview` endpoint exactly as an uploaded file would be — no new backend parser, since the universal parser + AI column-mapping fallback (ABA-390) already exist for unrecognised column shapes.
- From there it's the same preview screen, category suggestions, dedup, and commit flow every other import already uses — `alreadyImported` detection, `flagPossibleMerges`, everything.
- Likely most useful on the desktop web transactions screen (ABA-499) rather than the phone, since pasting a spreadsheet block into a large multiline field is a much more natural desktop interaction — could ship desktop-only for v1 and add a mobile entry point later if there's demand.

## Open questions
- Free-form (non-tabular) pasted text — e.g. someone pastes a numbered list of "12/03 Coffee 4.50" lines instead of a clean spreadsheet block — does that need the AI-extraction path (the one built for PDF text, ABA-390) rather than the column-mapping path, or is that out of scope for v1 (tab/comma-delimited only)?
- Row/size limits for pasted text, and how failures are surfaced (a malformed paste producing zero preview rows should explain why, mirroring the ABA-581 "fall back when a picked parser reads no rows" fix for the file path).
- Should this get its own `source`/`externalRef` scheme so a re-paste of the same data is deduped the same way a re-uploaded file already is?

## Cost estimate
3-5 days: mostly a client-side paste box + CSV-ify + wiring into the existing preview endpoint; no new backend parser required unless the free-form case above is included.
