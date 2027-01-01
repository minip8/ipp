**Approaches**
- A plain list: `start` is O(1), but every alarm and every timer that goes off scans all of them.
- A list sorted by due time, often kept as differences between neighbours: reading the head is O(1), `start` is O(n). Common in small firmware, and a fair answer if the candidate says how many timers there are.
- Expected: a min-heap of `(due, id)` with absolute times, and a map from id to its current state. Cancelled and replaced entries stay in the heap and are skipped when they reach the top, recognised by a version number. O(log n) amortised per start and per timer that goes off.
- An ordered set of `(due, id)` plus a map from id to due time does the same without stale entries.

**Common wrong turns**
- Storing remaining ticks and subtracting from all of them at each interrupt. Absolute times never need updating.
- Setting a repeating timer to `now + period`. Every late interrupt then shifts it for good. Use the moment it was due plus `period`.
- Collecting everything that is due first and putting repeating timers back afterwards: one that missed several moments goes off only once, or in the wrong place.
- Recognising stale heap entries by id alone. After `cancel(3)` and a new `start` of 3, the old entry looks alive again. A version number tells them apart, and so does comparing the due time with the one in the map.
- `alarm()` returning the time of a cancelled timer at the top of the heap.

**Hint ladder**
1. What does the hardware need to know about all these timers at any moment?
2. Which structure gives you the earliest one quickly while others are added?
3. A timer in the middle of the heap is cancelled. Do you have to take it out now?
4. A repeating timer goes off. When exactly is it due next?

**Follow-ups**
- When does `start` have to touch the hardware? Only if the earliest due time changes: the new timer comes before all others, or the earliest one was replaced by a later one.
- The interrupt arrives while `start` is changing the heap. Turn that interrupt off around the change and keep the section short. If the new due time has passed by the time the alarm is set, some hardware never fires: read the counter again after setting it.
- Callbacks instead of ids, which may start or cancel timers, including their own. Take the entry out (or put it back with its next time) before calling, hold no lock during the call, and never iterate over the structure while calling. What if a callback is slow? Do little in the interrupt and hand the rest to a thread.
- `sleep(t)` for threads: the callback wakes the thread.
- The counter has 32 bits and wraps. Compare with the sign of the difference, `(int32_t)(a - b) < 0`, which is right as long as all times in use are less than `2^31` ticks apart.
- Nearly all delays are under 256 ticks. Use a wheel: 256 lists, one per tick modulo 256, so that starting a timer and finding those of a tick is O(1). Longer ones wait in a heap or in a coarser wheel and move over when they come close.
- Many starts and cancels with long delays fill the heap with stale entries. Rebuild it when more than half are stale.
