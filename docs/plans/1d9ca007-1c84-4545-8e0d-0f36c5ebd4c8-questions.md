# Remarks for the owner (no answer needed)

- The landing page and `llms-full-pl.txt` still show the old title of the Erste article. The run was not
  allowed to start the landing build script. To refresh them, run from the project root and commit the
  result: `LANDING_BASE= ROBOTS="index,follow,max-image-preview:large" python docs/marketing/landing/build_landing.py`
