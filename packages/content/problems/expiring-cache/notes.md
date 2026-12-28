**Approaches**
- A map with a scan for expired entries and for the oldest one: right, O(n) per call.
- Expected: three structures. A hash map `key -> (value, expiry)`, a linked list in order of the last `set` with the map pointing into it, and a min-heap of `(expiry, key)`. Every call first pops the heap while its top is at or before `time`. A popped pair counts only if the map still has that expiry for the key: it may have been replaced or evicted since. O(log n) amortised.

**How it is built up in an interview**
1. A lifetime per entry, checked in `get` only.
2. Keys that are never read again: who removes them? Leads to the heap, or to a cleaner in the background.
3. A size limit. Now expired entries that still sit in the map do harm.

**Common wrong turns**
- One queue for both orders. The order of writing and the order of expiry differ as soon as lifetimes do.
- Evicting before dropping expired entries: a live entry is lost although there was room.
- Removing a key because an **old** heap pair for it expired, although the key was set again with a longer life.
- Evicting when a live key is only replaced.
- Moving an entry to the front in `get`. Here only writes count; ask how the code changes if reads count too.
- `time + ttl` reaches 2 * 10^9, which still fits in a signed 32-bit integer; ask the candidate to check.

**Hint ladder**
1. Which two questions must you answer quickly: what has expired, and what was written longest ago?
2. Can one ordering answer both? Give two entries for which it cannot.
3. What do you do with the heap's old pair when a key is set again?

**Follow-ups**
- Clean up in a background thread, in small steps that do not block readers. Why must it look at the expiry again before removing?
- Many threads: one lock, shards, or a lock per shard with its own capacity?
- A timing wheel instead of the heap. What does it give up?
- Many entries that expire in the same second, and all their readers going to the database at once.
