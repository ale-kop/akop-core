## PPR — where knowledge lives

Every piece of guidance belongs to exactly one of three kinds. They differ in
how long they live and in what makes an agent read them:

| kind | holds | lives | read when | folder |
|---|---|---|---|---|
| **Rules** | how the code *is* | as long as the code | you touch a file it covers | `ppr/rules/` |
| **Processes** | how we *do* something that repeats | until we decide otherwise | you are about to do it | `ppr/processes/` |
| **Progress** | one piece of work with an end | until it ships, then `done/` | someone asks to work on it | `ppr/progress/` |

This file holds only what applies everywhere, always. One fact, one home:
never copy a rule into this file or into a generated one — edit the canonical
file under `ppr/` and run the sync (`ppr/processes/maintain-ppr/`).

**Code first.** Read the code a task touches before any rule: a rule holds what
that code cannot say about itself (the why, the traps, the decisions), never a
second description of it. Some agents load a rule by themselves when a file it
covers is read, so in those do not open rules ahead of time; Claude Code does
not load one when a file is created, so read one beside it first. An agent that
loads no rules opens, from the map below, the ones for the files it is about to
change or create. Read a process when you are about to do it, and a spec when
someone asks about that work. The map is generated from each file's own
frontmatter.

<!-- ppr:map:start -->
<!-- ppr:map:end -->
