---
description: "Blade views: use the x-forms components, never raw controls"
paths:
  - "resources/views/**/*.blade.php"
---

# Blade components

- Never write a raw `<button>`, `<input>`, `<select>`, `<textarea>` or
  `<label>` in a view: use `<x-forms.*>`.
- Two places may emit the raw element: the form components themselves
  (`components/forms/*`), and a control that is accessibly a button but does
  not READ as one (a link-styled action, a disclosure trigger, a sortable `<th>`).
- `<x-forms.button>` emits its own spinner and label spans; never write them at
  a call site.
