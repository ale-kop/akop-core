---
description: "Deploy script: root stays out of the app's folder"
paths:
  - "Envoy.blade.php"
---

# Deploy — root stays out of the app's folder

- Envoy connects as root, and the app user can write the whole folder: anything
  root runs, reads or writes there hands a break-in to the app.
- Every command after a `cd` into the folder runs as the app user (`$asApp`,
  `$artisan`), both sides of `a && b` included.
- A task that must run as root installs from a fresh clone in a root-only temp
  dir, never from the app's folder.
