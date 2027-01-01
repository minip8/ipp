**Approaches**
- Second by second, or step by step for every worker: right, but there can be 10^9 seconds between two calls.
- Expected: one record per job (state, start, end), a queue of waiting jobs and a heap of (end, job) for the workers. Every call first advances to `now`: pop the ends that are due in order of time, settle that job, and let the worker start the next waiting job **at that end time**, not at `now`. O(log n) amortised per call, apart from the work on the strips.
- Cancelling a running job moves its end to `start + length * ((now - start) / length + 1)`. The old heap entry stays and is ignored when it comes up, because the job is no longer running or stopping. A cancelled waiting job is skipped when it reaches the front of the queue.

**How it is built up in an interview**
1. One worker in order of submission. Ask for the states and for every allowed move between them before any code.
2. Several workers. Which promises about order survive? Jobs still **start** in order of submission; they no longer finish in that order.
3. Cancelling a running job, and the race between cancelling and finishing.

**Common wrong turns**
- Starting the next job at the time of the call instead of when the worker became free.
- At a boundary between two steps, letting the job stop right there: the next step has already begun.
- Reporting a job as done because the step under way was its last, although `cancel` returned `true`.
- Counting a cancelled waiting job as work: a worker takes it and is lost, or the job behind it is not started.
- Pushing a new end for a stopping job and then freeing the worker twice.

**Hint ladder**
1. What are the states, and which events move a job from one to another?
2. If nobody calls for an hour, which moments in that hour matter?
3. When a worker becomes free at 40 and the next call comes at 100, when did the next job start?
4. What changes about the end of a job when it is cancelled while running?

**Follow-ups**
- Write it with real threads. One lock guards the states and the queue, with a condition variable for waiting workers. The image work is done outside the lock. The worker checks the state between steps, and finishing is "if still running, set done" under the lock: whichever of cancel and finish takes the lock first wins, and both agree on the outcome.
- How do the workers shut down? A flag checked under the condition variable, or one end marker per worker in the queue; decide whether waiting jobs are finished or dropped.
- How many workers? For work that keeps a processor busy, about one per core; in CPython such work written in Python needs processes, or a library that releases the global lock.
- The process restarts: what has to be on disk before `submit` returns, and what about jobs that were half done? Steps without side effects can simply be run again.
- Large jobs hold up small ones: separate queues, or smallest first with ageing, and the promise about the start order is given up.
- Jobs are never forgotten here. When may a result be deleted?
