**Approaches** (`n` jobs, `T` minutes)
- One job: the best of `(T / times[i]) * pays[i]`, rounded down in the division. O(n).
- Each once: 0/1 knapsack. `best[m]` is the most that fits in `m` minutes; for each job go through `m` from high to low, so that `best[m - t]` does not contain this job yet. O(n * T).
- Any mix: unbounded knapsack. The same loop from low to high, so that `best[m - t]` may contain this job already. O(n * T).
- Trying every set of jobs is O(2^n) and only good for checking small cases.

**How it is built up in an interview**
The three plans are usually asked one after another. Let the candidate finish the first in a few minutes, then ask what changes when jobs may not repeat, and then what changes in the code when they may.

**Common wrong turns**
- Taking jobs by pay per minute. In the example job 1 pays most per minute, but three of it leave 10 minutes unused and pay 135, not 150. The same goes for "each once".
- The wrong direction of the inner loop. It turns one plan into the other, and a test with a single short job shows it at once.
- 32-bit overflow: 5000 runs at 10^9 cents are 5 * 10^12.
- Reading only `best[minutes]` after starting the table with "impossible" values. Either start with zeros (`best[m]` means at most `m` minutes) or take the maximum of the table.
- Jobs longer than `minutes`: an index below zero, which Python accepts silently.

**Hint ladder**
1. If only one kind of job is allowed, how often does it fit?
2. Say the last job of the best plan is job `i`. What do you know about the time before it?
3. Which smaller answers do you need for `m` minutes, and may they already contain job `i`?

**Follow-ups**
- Return the jobs as well. (Keep for each job and minute whether it was taken, and walk back from the end.)
- Each job may be done at most `k[i]` times. (Split `k[i]` into 1, 2, 4, ... and a rest, and treat each part as one job of "each once".)
- Every job is followed by `s` minutes of cleaning, except the last one. (Add `s` to every time and to `minutes`.)
- Two cutters. (Any mix: twice the pay of one cutter. Each once: the table needs the time left on both.)
- `minutes` is 10^12 but all times are at most 100. (Let `t` be the time of a job with the best pay per minute. Among any `t` runs of other jobs, some have a total time that is a multiple of `t` and can be replaced by it without loss. So fewer than `t` other runs are needed, and a small table is enough.)
