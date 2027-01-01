**Approaches**
- Walk from each number to 1 with a counter: right, and the correct first answer. A start below 10^6 needs up to 524 steps (837799), and overlapping ranges repeat all of them.
- Expected: keep a map from number to steps for the life of the object. Walk until a number that is in the map, remembering the path, then go back along the path and store `steps of the next one + 1`. Every number is then walked through only once, over all calls.

**How it is built up in an interview**
1. The plain loop for one number, and what to do with zero and negative input.
2. "This is called many times." Which results can be reused? All numbers on the way, not only the start.
3. Without recursion: the path in a list, filled in backwards.

`longest` is there to ask about many numbers in one call; it needs nothing beyond `steps`.

**Common wrong turns**
- Caching only the number that was asked for. A different start then still walks all the way to a cached one or to 1.
- 32-bit overflow. From 113383 the walk passes 2482111348, and below 10^6 the peak is 56991483520 (from 704511). The steps fit in an int, the numbers on the way do not.
- A cache that is an array indexed by the number, without a check for numbers above its end.
- Testing only `n == 1` in the loop, so that 0 loops for ever.
- Counting numbers instead of steps: 1 takes 0 steps.
- `>=` instead of `>` in `longest` returns the last of several equal numbers.

**Hint ladder**
1. Write out the walks from 6 and from 12. What do they share?
2. When can a walk stop before it reaches 1?
3. At that moment, for which numbers do you know the answer, and in which order is it easiest to fill them in?

**Follow-ups**
- How big does the cache get? The walks from all starts up to 10^6 touch about 2.2 million different numbers, most of them above 10^6. Storing only numbers up to some bound in a plain array of 16-bit counts keeps memory fixed; the walk simply goes on through numbers above the bound.
- A least-recently-used bound instead: every lookup now also writes, which costs time and matters with threads.
- Several threads share the cache. A stored value never changes, so two threads that compute the same number only waste work, but the map itself still needs protection: a lock per shard, or a fixed array of atomic counts where 0 means "not known yet".
- Does the walk always reach 1? Nobody has proved it; it has been checked by computer far beyond these limits. For unlimited input, offer a cap on the steps.
