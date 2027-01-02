Some data is read all the time and changed now and then. Write `SharedLock`, a lock that lets many readers in together, or one writer alone.

- `lockRead()` waits until the caller may read. Any number of readers may be inside together.
- `unlockRead()` is called by a reader that leaves.
- `lockWrite()` waits until the caller may write. A writer is alone: no reader and no other writer is inside.
- `unlockWrite()` is called by a writer that leaves.

**Writers must not starve.** While a writer is waiting, readers that arrive later have to wait as well, even if other readers are still inside. The readers inside finish, and then a writer goes in before them.

When a writer leaves and both writers and readers are waiting, either may go next.

A waiting thread sleeps and does not use the processor. Every thread calls the matching `unlock` after its `lock`, and never locks again while it is inside.

Build it from an ordinary lock and condition variables. Do not use `std::shared_mutex` or another ready-made lock of this kind.

**How the tests call it**

You write only `SharedLock`. The tests start real threads and report what happened:

- `readersTogether(n)`: `n` readers go in and wait for each other. Returns the largest number inside at the same time.
- `writersCount(writers, rounds)`: each writer adds one to a plain number `rounds` times, always inside the lock. Returns the number.
- `mixed(readers, writers, rounds)`: writers change two numbers that always have to be equal, and readers compare them. Returns the final number, and how often a reader saw two different ones.
- `readersBehindWriter(n)`: `n` readers arrive while a writer is inside. Returns how many get in before the writer leaves, and how many after.
- `writerComesBetween()`: reader A is inside, then a writer arrives, then reader B. Returns who went in and out, in order.
- `writerAmongReaders(readers)`: readers come and go so that there is always one inside. Returns whether a writer gets in.
- `spinsWhileWaiting()`: whether the processor is busy while threads wait.

If your threads get stuck, the test ends with the time limit.

**Constraints**

- at most 16 threads at a time
