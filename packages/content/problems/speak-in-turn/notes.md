**What this is testing**
Ordering between threads: a shared "whose turn is it", a wait with a condition, and waking the right thread. The reported version has two threads, one for even and one for odd numbers. Start there if the candidate wants to.

**Approaches**
- Expected: one shared number `next` under a mutex. Thread `id` walks through `id`, `id + n`, and so on. For each `k` it waits until `next == k`, says it, sets `next = k + 1` and wakes the others. With one condition variable everybody has to be woken, because a single signal may reach a thread whose turn it is not.
- One condition variable or semaphore for each thread: thread `id` waits on its own and then signals that of `id + 1`. Each number wakes one thread instead of all. This is the better answer for a large `n`.
- Calling `say` while holding the mutex is fine here, since nobody else could do anything. Ask whether that is always wise.

**Common wrong turns**
- `notify_one` with a shared condition variable and more than two threads: the wrong thread wakes, goes back to sleep, and everything stops.
- Advancing `next` and letting go of the mutex before `say` has returned: the next thread speaks at the same time.
- Looping "while `next <= last`" and testing inside the wait only for the turn: after the last number the other threads wait for ever for a turn that does not come. Walking through the thread's own numbers avoids it.
- A plain flag without a lock: a data race in C++, and the waiting thread burns a whole core.
- Assuming that thread 0 starts first.

**Hint ladder**
1. Start with two threads. What does each of them need to know before it may speak?
2. What has to be true for thread `id` to say `k`? Where do you keep that fact?
3. You have just said `k`. Who can go on now, and does your signal reach exactly them?
4. What does each thread do after its last number?

**Follow-ups**
- Every number wakes all 16 threads. How do you wake only one?
- Solve it with semaphores only. What are their first values?
- One thread dies in the middle. How do the others find out?
- The threads are to stop early when somebody presses a key. Where do you check?
- Why is this slower than one thread that counts alone, and what does each switch cost?
