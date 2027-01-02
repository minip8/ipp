**What this is testing**
Whether the candidate can use a mutex with condition variables correctly: one lock around all state, a wait inside a loop, and a wake-up for the right side. The code is short, so leave time for the follow-ups.

**Approaches**
- Expected: a deque, one mutex, two condition variables (`notFull`, `notEmpty`). `put` waits on `notFull` while the queue is full, pushes, signals `notEmpty`. `take` mirrors it. One signal for each change is enough, because each change helps exactly one waiter.
- One condition variable works too, but only with "wake all": with one signal the wrong kind of thread may wake, find nothing to do and sleep again, while the right one sleeps on.
- Two counting semaphores (free places, items) and a mutex around the deque. Also right; ask in which order they are taken.

**Common wrong turns**
- `if` instead of `while` around the wait. Another thread can take the item between the signal and the wake-up, and wake-ups can happen for no reason.
- Signalling only when the queue changes from empty to non-empty. Two takers wait, two items arrive quickly, and the second put sees a non-empty queue: one taker sleeps for ever.
- One condition variable with one signal: all threads can end up asleep.
- Checking the size without the lock, or reading `size()` without it: a data race in C++ even if the value looks right.
- Taking the semaphores after the mutex: a full queue then blocks everyone, also the threads that would make room.
- Polling with a short sleep passes the tests. Ask about the delay and the wasted work.

**Hint ladder**
1. Which data do the threads share, and what protects it?
2. A thread finds the queue full. What must it let go of before it sleeps?
3. The thread has been woken. What may have happened since the signal?
4. After a `put`, which waiting threads can go on, and how many of them?

**Follow-ups**
- `put` and `take` with a time limit. Use one fixed deadline: starting the full time again after each wake-up could wait for ever.
- `close()`: waiting takers get what is left and are then told that it is over. Wake all of both sides.
- Replace the mutex by a spin lock. When is that faster, and what if its holder is suspended?
- One producer and one consumer without locks: a ring with two indices. The producer writes the item, then publishes its index with release; the consumer reads that index with acquire. The judge cannot show a wrong memory order, so talk it through.
- Where would two locks, one for each end, help?
