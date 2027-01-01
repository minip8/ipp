A theatre keeps one list of all jobs for its stage crew. Job `i` is described by `texts[i]` and by `jobs[i] = [done, due, parent, person, urgent, created]`:

- `done`: `1` if the job is finished, otherwise `0`
- `due`: the day it must be finished, or `-1` if it has no due day
- `parent`: the number of the job it is a part of, or `-1`
- `person`: the number of the person who has taken it, or `-1` if nobody has
- `urgent`: `1` or `0`
- `created`: the time it was written down; no two jobs have the same time

The crew wants a printed sheet of the jobs that still need somebody. Return the numbers of the jobs on it, from top to bottom.

**Which jobs are on the sheet.** Take the jobs that are not done and that nobody has taken. If several of these have the same text **and** the same due day (or all have none), keep only the one created first.

**Order.** Jobs with a due day come before jobs without one, and earlier days come first. If that is equal, urgent jobs come first. If that is equal too, the job created first comes first.

**Parts of a job.** The order above is used among jobs with the same parent, and among the jobs at the top level. A job is at the top level if it has no parent or if its parent is not on the sheet. A job whose parent is on the sheet is printed next to it:

- **before** the parent, if the part has a due day and the parent has a later one or none,
- **after** the parent otherwise.

Parts can have parts of their own. A job together with all its parts, at every depth, always stays one block, and the whole block takes the place of that job.

**Example**

| job | text | done | due | parent | person | urgent | created |
|---|---|---|---|---|---|---|---|
| 0 | hang the curtain | 0 | 12 | -1 | -1 | 0 | 5 |
| 1 | find a ladder | 0 | 10 | 0 | -1 | 0 | 8 |
| 2 | sew the hem | 0 | -1 | 0 | -1 | 1 | 9 |
| 3 | paint the door | 0 | -1 | -1 | -1 | 0 | 1 |
| 4 | paint the door | 0 | -1 | -1 | -1 | 1 | 7 |
| 5 | test the lamps | 0 | 12 | -1 | -1 | 1 | 6 |
| 6 | order bulbs | 0 | 11 | 5 | 4 | 0 | 2 |
| 7 | buy cable | 0 | 14 | 6 | -1 | 0 | 3 |

The answer is `[5, 1, 0, 2, 7, 3]`.

- Job 6 is taken, and job 4 repeats job 3, which was created first.
- At the top level are 0, 3, 5 and 7, because the parent of 7 is not on the sheet. Their order is 5 (day 12, urgent), 0 (day 12), 7 (day 14), 3 (no day).
- Job 1 is due before its parent 0 and is printed before it. Job 2 has no due day and is printed after it.

**Constraints**

- `1 <= texts.length = jobs.length <= 5000`, and each text has 1 to 30 characters
- `0 <= due <= 10^5` or `due = -1`, `0 <= person <= 1000` or `person = -1`, `0 <= created <= 10^9`
- `parent` is `-1` or the number of another job. Following parents never leads back to the same job, and no chain of parents has more than 300 jobs.
