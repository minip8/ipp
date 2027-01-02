**What this is testing**
Two sources that block, so one thread is not enough: whoever waits for one wire misses the other. Then a sliding window on each side, and the less obvious half of "bounded memory": not reading too far ahead.

**Approaches**
- Expected: one thread for each wire, and one lock around the shared state. For each wire keep the last value and a window (a queue) of readings that can still be in a pair. When a reading `v` arrives on wire A: drop from B's window everything that is at most `v - limit`, since later readings on A are even larger. Pair `v` with what is left there, as long as it is less than `v + limit`. Then put `v` into A's own window.
- Before it asks for the next reading, a thread looks whether its last value is already `limit` or more above the last value of the other wire. If so, it sleeps on a condition variable until the other wire has moved or ended. Nothing is late because of this: the next reading is even larger and has no partner yet. The two threads can never both sleep here, as only one wire can be ahead.
- A reading that is already too small for anything that can come on the other wire need not be stored at all.

**Common wrong turns**
- Asking the wires in turn, or always the one that is behind, in one thread. It hangs on a silent wire while a pair is ready.
- Holding the lock while calling `first()`. The other thread is then blocked as well.
- Dropping from a wire's **own** window by its own newest value. The other wire may be far behind and still need the old readings.
- Dropping only from the other side. If one wire is silent at a large value, the small ones of the other pile up in its own window.
- Forgetting the end: a thread that waits for the other wire to move must also wake up when that wire has ended, and then stop if nothing can come any more.
- Off by one: the difference must be less than `limit`, not equal.
- Stopping one value earlier, because the next value is at least `last + 1`. With `limit = 1` and the same last value on both wires, both threads then sleep for ever.

**Hint ladder**
1. You are waiting on the first wire, and a reading arrives on the second. Who handles it?
2. A reading 50 arrives on the first wire. Which readings of the second wire will never be needed again?
3. The second wire is silent at 50, and the first one has a million readings ready. How many of them are of any use now?
4. A thread has decided not to read on. What has to happen so that it goes on, and who tells it?

**Follow-ups**
- Ten wires, pairs between any two. What does one arrival do now, and which wire limits how far you read ahead?
- `emit` is slow. Should it be called inside the lock? What changes if it is not?
- Values that can repeat, or that are slightly out of order.
- The wires offer a read that does not block, or one call that waits for several (like `poll`). Write it with a single thread.
