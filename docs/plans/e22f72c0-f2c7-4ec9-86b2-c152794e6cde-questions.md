# Remarks for the owner (no answer needed)

## To run by hand
The public help site and landing were NOT regenerated: a security plugin refused the command that
included the two build scripts (it flagged the account e-mail address). From the repo root, in a
session, prefix with `!`, or run in your own terminal (Git Bash):

    python docs/marketing/help/build_help.py
    LANDING_BASE= ROBOTS="index,follow,max-image-preview:large" python docs/marketing/landing/build_landing.py

In-app help and the chat help index are regenerated.

## Incident during the run (reverted)
The refused command never wrote its helper script, and a two-day-old `/tmp/docs.py` from the
ABA-1007 task ran instead. It re-inserted text into 11 `user_docs/*/03-expenses-and-income.md`,
`docs/wiki/index.md` and `docs/wiki/log.md`. All of it was removed before committing.

## Decisions taken
- Both lent and borrowed debts get the repeats.
- Away mode skips only the 7/30 day repeats.
- No push action buttons and no reminder link in this pass.
- Snooze instead of moving the due date.

## Left uncommitted on purpose
Changes that were in the working tree before this run (product ideas, `.claude/`, marketing CSV,
a wiki line about Search Console in `log.md`, `marketing-site.md`) were not touched or committed.
