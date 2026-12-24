# Remarks for the owner (no answer needed)

- Members get no export during the restore window (open question of the idea; the smaller option). Say so if
  you want read-only export for them.
- Bots linked to a deleted account can still write to it, and repeated delete/restore has no notice cap.
  Both are under Known gaps in `docs/wiki/features/account-restore.md`.
- The landing page was not rebuilt: a permission guard refused the command that included it, and the help-text
  change does not need it. The public help site (`docs/marketing/help/build_help.py`) was not rebuilt either,
  because it was in the same refused command. To publish the new help paragraph there, run
  `python docs/marketing/help/build_help.py` and commit the pages (`git add -f`).
- Changes that were already uncommitted before this run were left alone, including a 2026-12-23 line in
  `docs/wiki/log.md`.
