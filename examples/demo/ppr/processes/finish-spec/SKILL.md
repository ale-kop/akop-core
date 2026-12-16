---
name: finish-spec
description: "Closing a spec whose every phase has shipped: move it to ppr/progress/done/ with a historical banner and update what points at it. Use when the last phase of a spec in ppr/progress is done."
---

# Finish a spec

1. Confirm every phase in the spec's checklist is ticked and its Status line
   says it is implemented.
2. Move the file to `ppr/progress/done/`.
3. Add this banner right under its title:

   > **Historical document.** Shipped on YYYY-MM-DD. The code and
   > `ppr/rules/` are the current truth; this records why it was built.

4. Update every reference to the old path (rules, other specs, README). Leave
   migrations that already ran in production untouched.
5. Run the sync (`maintain-ppr`), so the map's "Open work" list drops the spec.
