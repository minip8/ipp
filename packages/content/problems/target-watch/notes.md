**Approaches**
- Keep every reading and check the last `k` on each call: O(k) per call, and memory grows for ever.
- Keep the last `k` in a queue with a count of those equal to the target: O(1) time, but O(k) memory.
- Expected: one counter, the number of target readings in a row up to now. Add one for the target, set it to 0 for anything else, and answer `counter >= k`.

**Common wrong turns**
- `counter == k` instead of `>=` with a counter that keeps growing: the answer turns false again on the next matching reading.
- Setting the counter back to 0 after answering `true`. The windows overlap.
- Comparing each reading with the one before it instead of with the target: a long run of some other value then counts.
- Handling "fewer than `k` readings" with a second counter. The run can never be longer than the number of readings, so it is already covered.

**Hint ladder**
1. What does a single wrong reading do to the next `k - 1` answers?
2. Which part of the history can still change a future answer?
3. Can you keep that as one number?

**Follow-ups**
- `k` is given with each query? The same counter answers every `k`, as long as it is not stopped at one of them.
- At least `m` of the last `k` readings match? A wrong reading no longer wipes out the past, so the exact order of the last `k` matters: a ring of `k` bits and a count of the ones. O(1) time, `k` bits of memory.
- Many pairs of `(target, k)` at once? Only the latest reading and the length of its run are needed: a pair holds if its target is the latest reading and the run is at least its `k`.
- The stream never ends? The counter would overflow one day. Stop it at `k`.
- Readings within a tolerance of the target? Only the comparison changes. "The last `k` are within `d` of each other" is a different problem: it needs the minimum and maximum of a sliding window.
