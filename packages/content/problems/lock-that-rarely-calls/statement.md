A lock has to put waiting threads to sleep, and only the operating system can do that. But a system call is slow, and most of the time nobody is waiting. Write a lock that calls the system only when it must.

The system offers a simple `Futex`: threads can sleep "on" an atomic number.

```cpp
struct Futex {
    virtual void wait(std::atomic<int>& word, int expected) = 0;
    virtual void wakeOne(std::atomic<int>& word) = 0;
};
```

- `wait(word, expected)`: if `word` is **not** equal to `expected`, it returns at once. Otherwise the thread sleeps until it is woken. The comparison and falling asleep are one step: no `wakeOne` can get lost in between. `wait` may also return for no reason.
- `wakeOne(word)` wakes one thread that sleeps on this word. If none does, the call was wasted.

Write `QuietLock`:

- `QuietLock(futex)` makes a lock that is free. All system calls go through `futex`.
- `lock()` waits until no other thread holds the lock, and then the caller holds it.
- `tryLock()` takes the lock if it is free and returns `true`. Otherwise it returns `false` at once. It never calls the futex.
- `unlock()` gives the lock back. Only the thread that holds it calls it.

**Rules**

- If no other thread wants the lock, `lock` and `unlock` make **no** call to the futex, neither `wait` nor `wakeOne`. After threads have been waiting, one wasted call is allowed before the lock is quiet again.
- A thread that waits for long must sleep in `wait`. It may look at the lock a limited number of times before that.
- One `unlock` wakes at most one thread. As long as the lock is given back again and again, every waiting thread gets it in the end.

Use `std::atomic<int>` and the futex. Do not use a ready-made lock, semaphore or condition variable, nor `std::atomic::wait`.

**How the tests call it**

You write only `QuietLock`. The tests start real threads with their own futex, and report what happened:

- `alone(rounds)`: one thread locks and unlocks `rounds` times, every second time with `tryLock`. Returns how many calls of `tryLock` were successful and how often the futex was called.
- `sleepers(n)`: while the lock is held, `n` threads call `lock`. Returns how many of them fall asleep in the futex, how many have the lock or had it after one `unlock` (whoever gets it keeps it at first), and how many had it in the end.
- `wokenForNothing(n)`: the same, but all sleepers are woken while the lock is still held. Returns how many get the lock then, how many are asleep again afterwards, and how many had it in the end.
- `refusedBetween(n)`: the same, but while they sleep, `tryLock` is called. Returns what it returned (1 or 0), and how many of the sleepers had the lock in the end.
- `quietAgain(n, rounds)`: `n` threads sleep while the lock is held, and then get it one after the other. When all have finished, one thread locks and unlocks once, and then `rounds` more times. Returns how often the futex was called during these `rounds`.
- `addTogether(threads, rounds)`: each thread adds one to a plain number `rounds` times, always inside the lock. The futex sometimes returns for no reason. Returns the number.

If your threads get stuck, the test ends with the time limit.

**Constraints**

- C++23 (GCC), at most 15 threads at a time
