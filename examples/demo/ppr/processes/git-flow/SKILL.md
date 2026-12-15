---
name: git-flow
description: "How a finished change ships: a branch from main, one commit, a local --no-ff merge, a push of main; a human runs the deploy. Use when a change is done (tests green, build clean), or when asked to commit, merge, push or open a pull request."
---

# Git flow

1. Start from an up-to-date `main` and create a branch: `feat/…`, `fix/…`,
   `perf/…`, `docs/…`.
2. Make ONE commit on it. Subject in English, imperative, under 72 characters.
3. Merge it into `main` locally with `git merge --no-ff <branch>`. Subject:
   `Merge <branch>: <summary>`; the body repeats the commit's body.
4. `git push origin main`. This is standing authorization: do it as the last
   step of every finished change, without asking, and report it.
5. Do NOT deploy. A human runs `envoy run deploy`, which deploys whatever
   `origin/main` holds — an unpushed merge deploys nothing.

There are no pull requests in this project.
