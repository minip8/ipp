**What this is testing**
First the question: does each item go to one consumer or to all? Here it is all, which is the easier case to do without locks, because every variable has exactly one writer. Let the candidate say who writes what.

**Approaches**
- Expected: a slot array, one counter `published`, written by the publisher, and one counter for each listener, written by that listener. The counters only grow, and `counter % capacity` is the slot. Full: `published - slowest listener == capacity`. Empty for a listener: its counter equals `published`. All slots can be used, because counters that are equal and counters that are `capacity` apart look different.
- The publisher keeps the smallest counter it has seen and looks at all listeners again only when the ring seems full.
- A lock around everything passes the tests. Take it as a first version, then ask what it costs.

**Memory order** (the tests cannot show a mistake here)
- The publisher writes the slot, then stores `published` with release. A listener loads it with acquire, so it sees the finished item.
- The listener copies the item, then stores its own counter with release. The publisher loads it with acquire **before** it overwrites the slot. Otherwise the copy and the overwriting could overlap.
- One's own counter can be loaded relaxed.
- Put each listener's counter on its own cache line, and `published` too. Without that, listeners that share nothing slow each other down. It changes the speed, not the result.

**Common wrong turns**
- Storing the counter before the slot is written or copied. In C++ this one does show in the tests.
- Comparing with the fastest listener, or with only one.
- Indices that wrap at `capacity`: full and empty look the same, and one slot is given up.
- `leave` only marks the listener as gone, and the publisher still counts it.
- A cached smallest counter that is never brought up to date.

**Hint ladder**
1. What does each listener have to remember? Who else needs to know it?
2. When may slot `i` be overwritten?
3. Which variables are written by more than one thread? Can you arrange it so that there are none?
4. In which order must the publisher write the item and the counter? And the listener?

**Follow-ups**
- Each item goes to only one of the consumers. They now compete for the same counter (compare-and-swap), and the publisher needs a sequence number in each slot to know that the reader has finished.
- The publisher must never wait: it overwrites, and a slow listener has to notice that it missed something. How does it know that the item it copied was not changed meanwhile?
- A listener joins while the ring is running. From which item on does it read, and what can go wrong?
- How should a listener wait when there is nothing: spin, yield or sleep?
