# Remarks for the owner (no answer needed)

- Early repayment fee is not recorded; "saved" is interest only, before any bank fee.
- Saving is computed from the loan's terms and ignores a bank-balance correction entered after the first
  overpayment (otherwise the saving would read as zero).
- How many users have a loan entered was not checked (needs a production query).
- Not tried in a running app or against a real database: verified by unit tests and typecheck only.
- The migration applies on the next deploy.
- The public help site (and landing) was NOT rebuilt: a permission check refused the command that ran the
  two build scripts. To publish the new help paragraph, run step 5 of the finish-aba-task skill yourself.
