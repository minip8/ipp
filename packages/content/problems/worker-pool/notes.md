**What this is testing**
Putting a queue, a lock, a condition variable and a stop flag together, and above all a shutdown that neither loses jobs nor hangs.

**Approaches**
- Expected: a deque of jobs, a mutex, one condition variable and a `stopping` flag. A worker waits until there is a job or the pool is stopping, leaves only if it is stopping **and** the deque is empty, takes the front job, lets go of the lock and runs it. `shutdown` sets the flag under the lock, wakes everybody and joins.
- A blocking queue plus one "stop" marker for each worker. Also right, as long as `submit` refuses jobs after the markers, otherwise they are stuck behind them.

**Common wrong turns**
- Running the job while holding the lock: only one job runs at a time, and a job that submits another one blocks for ever. (Not with Python's default `threading.Condition()`: its lock may be taken again by the same thread, so there only the first half shows.)
- Leaving as soon as `stopping` is set: jobs still in line are lost.
- Setting the flag without the lock. A worker that has just checked it and is about to sleep misses the signal, and `join` never returns.
- `notify_one` in `shutdown`: the other workers sleep on.
- A new thread for each job: no limit, and `together` sees more threads than workers.
- No try/catch around the job. In C++ an exception that leaves a thread's function ends the whole program.
- In C++, members in the wrong order: threads that start in the constructor may use a mutex declared after them, which does not exist yet.

**Hint ladder**
1. What does a worker do in its whole life? Write that loop first.
2. What are the two reasons for waking a worker up?
3. When `shutdown` is called, 50 jobs are still in line. Which condition lets a worker go home?
4. What is locked while a job runs?

**Follow-ups**
- `submit` returns a future with the result or the exception. Where is the exception stored?
- The line may hold at most 100 jobs. Should `submit` wait, refuse, or run the job itself? What if the caller is a job?
- One line for 64 workers becomes a bottleneck. Give each worker its own and let idle ones steal: from which end?
- A job waits for the result of another job in the same pool. When does that hang?
- How many workers would you start for jobs that compute, and for jobs that wait for a network?
