**What this is testing**
The difference between a semaphore and a mutex. A semaphore counts and has no owner. The plain version is two lines, and everything after that is about what it lacks.

**How it is built up in an interview**
1. A semaphore that starts at 1: `lock` is acquire, `unlock` is release. Ask what goes wrong if somebody calls `unlock` twice, or if a thread locks twice.
2. Add an owner, so that only the holder can unlock.
3. Add a depth, so that the holder can lock again.

**Approaches**
- Expected: a semaphore that starts at 1, an `owner` and a `depth`. `lock`: if `owner` is me, add one to `depth`. Otherwise acquire, then set `owner = me` and `depth = 1`. `unlock`: if `owner` is not me, return false. Take one off `depth`, and at 0 clear the owner **first** and then release.
- Why the check without holding anything is safe: `owner == me` can only be true if I wrote it myself and have not cleared it. Whatever other threads write, it is never my id. (One exception: ids are reused, so if a thread ends while it holds the lock, a new thread may find its own id there. Ending like that is already a bug.) In C++ `owner` still has to be atomic, because it is read while others write it. Relaxed order is enough for it, as the semaphore orders the data. `depth` is only touched by the holder and can be plain.

**Common wrong turns**
- Starting the semaphore at 0: the first `lock` waits for ever.
- `unlock` without a check: releasing a free lock raises the count to 2, and two threads get in. With `std::binary_semaphore`, whose largest count is 1, it is undefined behaviour.
- Releasing before clearing the owner. The next thread writes its own id, and the late clear wipes it out. Its `unlock` then returns false and the lock stays closed.
- Clearing `owner` at every `unlock` instead of at depth 0.
- A plain `owner` in C++: a data race, even if the tests pass.
- `while (!try_acquire())`: right, but it burns the processor.

**Hint ladder**
1. Forget owners for now. What is the first value of the semaphore, and what do the two methods do?
2. The thread that holds the lock calls `lock()` again. What happens in your version? What would you have to remember?
3. You read the owner while another thread may be changing it. Can you ever wrongly read your own id?
4. In the last `unlock` you do two things. What if another thread gets in between them?

**Follow-ups**
- A low-priority thread holds the lock, a high-priority one waits, and a medium one keeps the processor. What happens, and why can a plain semaphore not help? (Priority inheritance needs to know the owner.)
- Going to the kernel for every `lock` is slow. Keep a count of threads in front, and use the semaphore only when there is a second one. How?
- The holder dies. What do the others see?
- When is unlocking from another thread exactly what you want, so that a semaphore is the right tool?
- Why are many people against locks that can be taken twice?
