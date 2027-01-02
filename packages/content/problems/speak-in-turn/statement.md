`n` threads count together from 0 to `last`. Thread 0 says 0, thread 1 says 1, and so on. After thread `n - 1` it is thread 0's turn again.

Write `Turns`:

- `Turns(n, last)` is made once and shared by all `n` threads.
- `run(id, say)` is called once by each thread, with its own `id` from 0 to `n - 1`. It calls `say(k)` for every `k` from 0 to `last` with `k % n == id`, and then returns.

Over all threads the calls of `say` must happen in the order 0, 1, 2, ..., `last`. A call may begin only when the one before it has **returned**. `say` can take a while.

The threads start in any order, some of them late. A thread that waits for its turn sleeps and does not use the processor. When the counting is over, every thread has to return, also one that never had a number to say.

**How the tests call it**

You write only `Turns`. The tests start `n` real threads and report what happened:

- `count(n, last)`: returns `[k, id]` for every call of `say`, in order: the number and the thread that said it.
- `countWithLateThread(n, last, late)`: the same, but thread `late` starts only after the others have been waiting for a while.
- `returned(n, last)`: returns how many of the `n` threads have come back from `run` in the end.
- `spinsWhileWaiting(n)`: whether the processor is busy while threads 1 to `n - 1` wait for thread 0, which has not started yet.

If your threads get stuck, the test ends with the time limit.

**Example**

With `n = 2` and `last = 4`, thread 0 says 0, 2 and 4, and thread 1 says 1 and 3.

**Constraints**

- `1 <= n <= 16`
- `0 <= last <= 1000`
