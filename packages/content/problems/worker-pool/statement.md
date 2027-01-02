Write `WorkerPool`, a fixed group of threads that run jobs for everybody else.

- `WorkerPool(workers)` starts exactly `workers` threads. They run all jobs, and no other thread ever runs one.
- `submit(job)` adds a job, a function without arguments or result, to the end of the line and returns `true` **without waiting** for it to run. After `shutdown` has been called it adds nothing and returns `false`.
- `shutdown()` lets the workers finish **every** job submitted before it, also the ones not started yet, then ends all worker threads, and returns only when they have ended.

Jobs are started in the order in which they were submitted. A free worker takes the next job at once. A worker with nothing to do sleeps and does not use the processor.

A job may throw an exception. It is ignored, and the worker goes on with the next job. A job may call `submit`, but never `shutdown`.

`submit` may be called from many threads at a time. `shutdown` is called once, by a thread that is not a worker.

Do not use a ready-made pool such as `concurrent.futures`.

**How the tests call it**

You write only `WorkerPool`. Every call below makes a new pool with the given number of workers, and shuts it down.

- `startOrder(n)`: submits jobs 0 to n - 1, and returns their numbers in the order in which they started. Used with one worker only.
- `runAll(n)`: submits `n` jobs, calls `shutdown`, and returns how many have run.
- `together(n)`: submits `n` jobs, twice. The jobs wait for each other for a moment. Returns the largest number of jobs that ran at the same time, and the number of different threads that ran any of the jobs.
- `submitWhileBusy(n)`: keeps all workers busy and then submits `n` jobs. Returns how many of those calls of `submit` returned while the workers were still busy, and how many jobs ran in the end, the ones that kept the workers busy included.
- `withFailures(n)`: submits `n` jobs, where jobs 0, 3, 6 and so on throw. Returns how many of the others ran.
- `chain(length)`: a job submits the next one, which submits the next one, until `length` jobs have run. Returns how many ran before `shutdown` was called.
- `afterShutdown()`: calls `shutdown` and then submits a job. Returns what `submit` returned (1 or 0), and how many times the job ran.
- `spinsWhileIdle()`: whether the processor is busy while the pool has no jobs.

**Constraints**

- `1 <= workers <= 12`
- at most 3,000 jobs at a time
