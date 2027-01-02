Your system has semaphores but no locks. Write `OwnedLock` on top of one.

- `lock()` waits until no other thread holds the lock, and then the caller holds it. A thread that holds it already may call `lock()` **again**. That returns at once.
- `unlock()` gives back one `lock()` of the calling thread, and returns `true`. The lock is free for others when the thread has called `unlock()` as often as `lock()`. If the caller does not hold the lock, nothing changes, and it returns `false`.

A waiting thread sleeps and does not use the processor.

Use a semaphore and ordinary or atomic variables. In C++ there is `std::binary_semaphore` in `<semaphore>`, with `acquire()` and `release()`, and in Python `threading.Semaphore`. Do not use a ready-made mutex, lock or condition variable. In C++ `std::this_thread::get_id()` tells you which thread is calling, and in Python `threading.get_ident()`.

**How the tests call it**

You write only `OwnedLock`. The tests start real threads and report what happened:

- `addTogether(threads, rounds)`: each thread adds one to a plain number `rounds` times, always inside the lock. Returns the number.
- `lockAgain(times)`: a thread locks `times` times, and then another one waits for the lock. Returns whether the other is in after `times - 1` unlocks, and whether it is in after the last one (1 or 0).
- `unlockByStranger()`: a thread holds the lock and another calls `unlock()`. Returns what it returned (1 or 0), how many others can get in after that, and how many when the holder has left.
- `unlockWithoutLock(times, threads)`: `unlock()` is called `times` times on a free lock, and then the threads use the lock. Returns how many of the calls returned `true`, and the largest number of threads inside at the same time.
- `handOver(threads, rounds)`: like `addTogether`, but every thread locks twice and unlocks twice in each round.
- `spinsWhileWaiting()`: whether the processor is busy while a thread waits.

If your threads get stuck, the test ends with the time limit.

**Constraints**

- at most 16 threads at a time
- a thread holds the lock at most 1,000 times at once
