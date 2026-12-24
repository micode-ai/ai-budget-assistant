---
id: monobank-statement-import
title: 'Import monobank statements without column mapping'
status: building
priority: P2
created_at: 2026-12-24
jira_ticket:
orchestration_run: 312c6619-d6b5-4d84-a4e5-600df2917bfa
---

# Import monobank statements without column mapping

## User story
As a monobank user in Ukraine, I want to drop my statement file into the app and have it read correctly, so that I do not have to map columns or spend AI quota on it.

## Value hypothesis
PrivatBank import shipped (ABA-932), and its parser deliberately does not claim monobank files. A monobank export is therefore left to the generic or AI path, although the app has a Ukrainian locale and supports UAH.

## Sketch
- A monobank parser for the CSV export, with Ukrainian and English headers.
- Book rows in the card currency and keep the original transaction amount in the description, as the PrivatBank parser does.
- Use the MCC column, if the export has it, to suggest categories.
- Read cashback and commission columns without creating extra transactions by default.
- List monobank in the import screen for the `ua` and `ru` languages.

## Open questions
- Real export samples are needed; which header variants are current?
- How many users import from monobank today through the AI path? Check import batches before building.
- Should jar (savings) movements be treated as own-account transfers?

## Cost estimate
About 2 to 4 days, given sample files.
