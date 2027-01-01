With `N` entries in `K` logs:

**Approaches**
- Look at the first unused entry of every log at each step: O(N * K).
- Put everything in one list and sort by minute: O(N log N) time and O(N) memory. If the logs are appended in pipe order and the sort is stable, the minute alone is enough as the key. It is right and passes; then ask for a version that uses the fact that each log is sorted.
- Expected: a min-heap with the next entry of each log, keyed by `(minute, pipe)`. Pop one, add its litres to the level, and push the next entry of the same log. O(N log K) time and O(K) memory besides the output.
- Merging the logs in pairs is also O(N log K), but needs all of them in memory.

**Why the key is enough**
- A log has at most one entry in the heap, so `(minute, pipe)` is never equal for two of them, and the next entry of a log cannot come out before the one in front of it.

**Common wrong turns**
- Pushing the first entry of an empty log.
- Sorting `[minute, pipe, litres]` as a whole: entries of one pipe in the same minute are then reordered by litres.
- A C++ `priority_queue` gives the largest first, and its order for equal minutes is not defined unless the pipe is part of the key.
- Giving one level per minute instead of one per entry.
- A 32-bit level. It can reach 10^14.

**Hint ladder**
1. Which entries could be the very first one?
2. After you have used an entry, which new one becomes possible?
3. What structure gives the smallest of `K` candidates quickly?

**Follow-ups**
- The logs are live streams. When is it safe to give out the next level? (Only when every pipe has shown its next entry, or has promised that nothing older will come. One silent pipe blocks the rest, so real systems send "nothing until minute t" messages or wait a limited time.)
- Entries of a log can come up to `d` minutes late. (Put each log in order first with a small heap of its own: an entry may leave it once the newest minute seen in that log is more than `d` later. Then merge as before.)
- Give one level per minute. (Add up everything in the same minute before giving it out.)
- `K` is 2. (Two pointers, no heap.)
