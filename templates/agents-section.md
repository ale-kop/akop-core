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

Some agents load a rule by themselves when a file it covers is touched; others
do not. **Whatever agent you are: before touching files or doing a task, find
the matching lines below and read those files first.** The map is generated
from each file's own frontmatter.

<!-- ppr:map:start -->
<!-- ppr:map:end -->
