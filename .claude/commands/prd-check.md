---
description: Check a feature or the whole app against the Digital Heroes PRD requirements
argument-hint: [feature or PRD section, optional]
---

Check $ARGUMENTS (or the whole app if empty) against the PRD.

1. Read `notes/01-requirements.md` (the PRD → code traceability table) and the PRD testing checklist in `notes/10-services-and-keys.md §6.3`.
2. For each relevant requirement, open the code it points to and confirm it is actually implemented and enforced on the server (not only in the UI).
3. Report a table: requirement · status (done / partial / missing) · evidence (file:line) · gap. Keep it factual and do not change code unless asked.
