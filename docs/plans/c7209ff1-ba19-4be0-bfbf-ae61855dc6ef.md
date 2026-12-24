# API quality gate before deploy (tech-debt api-unit-tests-lint-typecheck-not-in-ci)

- [x] Measure: typecheck / test / lint (check mode) for api, inbound-mail, admin
- [x] Fix or scope what is red
- [x] Add `.github/workflows/api-quality.yml` (reusable) and make deploy `needs:` it
- [x] finish-aba-task: issue, wiki, finding status
- [x] Commit (no push), finish run

Note: the working tree has unrelated pre-existing changes; commit only own paths.
