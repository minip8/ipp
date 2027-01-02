**What this is testing**
A short task on top of slow calls: a pool of fixed size, errors inside threads, and results that do not depend on who is done first. The sorting is the easy part, so let the candidate spend the time on the lookups.

**Approaches**
- Expected: `atOnce` workers that take the next index from a shared counter or a pool, and write the result into the place of that order. Join them all, then pick the two smallest by (failed, minutes, position). One pass is enough; a full sort is fine too.
- One thread per order and a semaphore around the call: the same behaviour, but up to 1000 threads for 8 places. The judge does not allow that many threads, and the statement says so.
- Shared "best two" under a lock while the lookups run: also right, if the position is part of the comparison.

**How it is built up in an interview**
1. A plain loop with one lookup after the other. 1000 orders of 200 ms take more than three minutes.
2. All at the same time. What does the service say to 1000 calls?
3. A fixed number of places.
4. Lookups that fail, and some that are very slow.

**Common wrong turns**
- Groups of `atOnce` orders, or a fixed share of the orders for each thread: one slow lookup then holds up others, although places are free.
- An exception that leaves a thread. In C++ it ends the program. In Python it is lost with a plain `Thread`, or comes out of the `result()` of the future.
- Adding the results to a list in the order in which they arrive, and breaking ties by that.
- `-1` or `0` as the result of a failed lookup, which then sorts first.
- In C++, adding to one `vector` from several threads without a lock. Writing to different places of a vector that has its full size is fine.
- Fewer than two orders.

**Hint ladder**
1. What takes the time here? What can go on meanwhile?
2. At most `atOnce` calls: who decides when the next one may start?
3. One lookup takes a minute. Which of your threads wait for it?
4. The results come in any order. How do you still break ties by the list?

**Follow-ups**
- A time limit for each lookup. Can you stop a thread that is stuck in a call? Usually not; you stop waiting for it, and it keeps its place. What does that do to the pool?
- A limit for the whole answer: after 2 seconds, rank with what is known.
- Cache the arrival times. For how long is one still good? If two requests miss at the same moment, only one should ask the service.
- The function itself is called by many threads. Is `atOnce` a limit for each call or for the whole shop?
- The best two change all the time. Would you ask again, or have the service tell you?
