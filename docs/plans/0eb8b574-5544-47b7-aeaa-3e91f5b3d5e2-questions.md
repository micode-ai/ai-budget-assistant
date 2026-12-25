# Remarks (no answer needed)

- The landing page's "From the blog" link still quotes the old title with "(CSV)". Its build script
  (`docs/marketing/landing/build_landing.py`) was refused by a privacy guard in this session (the
  script matches the account's e-mail), so it was not run; the proposal asked only for a blog build.
  The next landing build picks the new title up:
  `LANDING_BASE= ROBOTS="index,follow,max-image-preview:large" python docs/marketing/landing/build_landing.py`
- The article's second paragraph still says Revolut's "CSV has a fixed column layout". The app
  accepts both CSV and Excel; this was left as is, being outside the proposal.
- The proposal asked for nothing beyond the article change and the blog rebuild.
