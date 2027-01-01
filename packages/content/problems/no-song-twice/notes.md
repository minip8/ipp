**How it is built up in an interview**
1. One range: put its songs in a set and stop at the first one already there. O(length).
2. Many ranges on the same list: that repeats the same work.
3. Constant time per range after the best possible preparation (this problem).

**Approaches**
- A set per range: O(n) for each, too slow for many long ranges.
- A table of all pairs `[first, last]`: constant time per range, but O(n^2) memory.
- Expected: for every position `last`, find `start[last]`, the smallest `first` for which the range has no repeat. The answer is `first >= start[last]`. One pass with the last position of each song: `start[i] = max(start[i - 1], previous position of played[i] + 1)`. O(n) preparation, O(1) per range, O(n) memory.
- The same array comes out of a sliding window that drops songs from the left until the new one fits.

**Why one number per position is enough**
- A part of a range without repeats has no repeats either. So for a fixed `last`, every `first` from `start[last]` on is fine and every earlier one is not.

**Common wrong turns**
- Using only the previous position of `played[last]`. The repeat can be between two songs inside the range: `[0, 3]` in `[4, 4, 1, 2]` ends with a song that was played once.
- Forgetting the `max`: in `[1, 2, 2, 1]` the last song alone would move the start back from 2 to 1.
- Prefix counts of different songs: the number of different songs in a range is not the difference of two prefix counts.

**Hint ladder**
1. If a range has no repeat, what do you know about shorter ranges inside it?
2. Fix where the range ends. Which starting points work?
3. How does the earliest good start change when the end moves by one?

**Follow-ups**
- Allow every song up to `k` times in a range. (The same array, from a window that keeps a count per song.)
- How many different songs are in the range? (Not answered by this array. Offline: sort the ranges by `last`, keep a 1 at the latest position of each song in a Fenwick tree, and sum from `first` to `last`.)
- The list changes between questions. (Keep the previous position of the same song for every position. A range has no repeat if the largest of these in it is below `first`, so use a segment tree for the maximum, and an ordered set of positions per song to update it.)
- The songs arrive live. (Nothing changes: `start` only looks back, so append to it.)
