A workshop can use a laser cutter for `minutes` minutes. Job `i` takes `times[i]` minutes without a break and pays `pays[i]` cents each time it is finished. The cutter does one job at a time, and a job that is not finished when the time is up pays nothing. No time is lost between jobs, and the cutter may stand idle.

The workshop compares three plans:

- **One job:** choose a single job and do only that one, as often as you like.
- **Each once:** choose any jobs, but do each of them at most once.
- **Any mix:** choose any jobs and do each of them as often as you like.

Return the largest pay for each plan as a list `[one job, each once, any mix]`. A plan in which no job can be finished pays `0`.

**Example**

```
times   = [30, 20, 45]
pays    = [60, 45, 100]
minutes = 70
answer  = [135, 145, 150]
```

- One job: job 1 fits three times and pays 135. Job 0 fits twice for 120, and job 2 once for 100.
- Each once: jobs 1 and 2 take 65 minutes and pay 145.
- Any mix: job 0 once and job 1 twice take all 70 minutes and pay 150.

**Constraints**

- `1 <= times.length == pays.length <= 200`
- `1 <= times[i] <= 10^4`
- `1 <= pays[i] <= 10^9`
- `0 <= minutes <= 5000`
